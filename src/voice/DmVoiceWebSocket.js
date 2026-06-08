const WebSocket = require('ws');
const { EventEmitter } = require('events');

class DmVoiceWebSocket extends EventEmitter {
    constructor(connection, url) {
        super();
        this.connection = connection;
        this.url = url;
        this.ws = null;
        this.heartbeatInterval = null;
        this.lastSeq = 0;
        this.daveReady = false;
        this.secretKeyReady = false;
        this.readyEmitted = false;
    }

    connect() {
        this.connection.manager.client.emit('debug', `[DmVoiceWS] Connecting to ${this.url}`);
        this.ws = new WebSocket(this.url);

        this.ws.on('open', () => {
            this.connection.manager.client.emit('debug', `[DmVoiceWS] Opened`);
            this._onOpen();
        });
        this.ws.on('message', (data) => this._onMessage(data));
        this.ws.on('close', (code, reason) => {
            this.connection.manager.client.emit('debug', `[DmVoiceWS] Closed ${code} ${reason}`);
            this._onClose(code, reason);
        });
        this.ws.on('error', (err) => {
            this.connection.manager.client.emit('debug', `[DmVoiceWS] Error: ${err.message}`);
            this.connection.emit('error', err);
        });
    }

    send(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.connection.manager.client.emit('debug', `[DmVoiceWS] >> OP ${data.op}`);
            this.ws.send(JSON.stringify(data));
        }
    }

    sendBinaryMessage(opcode, payload) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            try {
                this.connection.manager.client.emit('debug', `[DmVoiceWS] >> [bin] OP ${opcode}`);
                const message = Buffer.concat([Buffer.from([opcode]), payload]);
                this.ws.send(message);
            } catch (err) { /* ignore */ }
        }
    }

    _onOpen() {
        // We wait for OP 8 (Hello) before identifying
    }

    _onMessage(data) {
        let op;
        let d;
        let isBinary = false;
        let payload;

        if (Buffer.isBuffer(data) && data.length > 2 && data[0] !== 123) {
            isBinary = true;
            try {
                this.lastSeq = data.readUInt16BE(0);
                op = data.readUInt8(2);
                payload = data.subarray(3);
                this.connection.manager.client.emit('debug', `[DmVoiceWS] << [bin] OP ${op} (seq: ${this.lastSeq})`);
            } catch (err) {
                return;
            }
        } else {
            try {
                const json = JSON.parse(data.toString());
                op = json.op;
                d = json.d;
                this.connection.manager.client.emit('debug', `[DmVoiceWS] << OP ${op}`);
            } catch (err) {
                return;
            }
        }

        if (isBinary) {
            if (!this.connection.dave) return;

            try {
                if (op === 25) { // DaveMlsExternalSender/Announcement
                    this.connection.dave.setExternalSender(payload);
                    this.connection.manager.client.emit('debug', `[DaveSession] Processed OP 25`);
                } else if (op === 27) { // DaveMlsProposals
                    const res = this.connection.dave.processProposals(0, payload.subarray(1), Array.from(this.connection.connectedClients));
                    if (res) this.sendBinaryMessage(28, res);
                } else if (op === 28 || op === 29) { // DaveMlsCommit/Epoch
                    const { transitionId, success } = this.connection.dave.processCommit(payload);
                    if (success && transitionId > 0) {
                        this.send({ op: 23, d: { transition_id: transitionId } });
                    }
                } else if (op === 30) { // DaveMlsWelcome
                    const { transitionId, success } = this.connection.dave.processWelcome(payload);
                    if (success && transitionId > 0) {
                        this.send({ op: 23, d: { transition_id: transitionId } });
                    }
                }

                if (this.connection.dave.ready) {
                    if (!this.daveReady) {
                        this.daveReady = true;
                        this.connection.manager.client.emit('debug', `[DmVoiceWS] DAVE Session Ready! Code: ${this.connection.dave.voicePrivacyCode}`);
                        this._checkReady();
                    }
                }
            } catch (err) {
                this.connection.manager.client.emit('debug', `[DmVoiceWS] DAVE Error: ${err.message}`);
            }
            return;
        }

        switch (op) {
            case 8: // Hello
                this.connection.manager.client.emit('debug', `[DmVoiceWS] Heartbeat started (${d.heartbeat_interval}ms)`);
                this.heartbeatInterval = setInterval(() => {
                    this.send({
                        op: 3,
                        d: {
                            t: Date.now(),
                            seq_ack: this.lastSeq
                        }
                    });
                }, d.heartbeat_interval);

                // For DM calls, use channel_id as server_id
                const serverId = this.connection.channelId;
                this.send({
                    op: 0,
                    d: {
                        server_id: serverId,
                        user_id: this.connection.manager.client.user.id,
                        session_id: this.connection.session_id,
                        token: this.connection.token,
                        video: true,
                        streams: [{ type: "screen", rid: "100", quality: 100 }],
                        protocols: ["dave"],
                        max_dave_protocol_version: 1
                    }
                });
                break;
            case 2: // Ready
                this.connection.manager.client.emit('debug', `[DmVoiceWS] Ready! SSRC: ${d.ssrc} IP: ${d.ip} Port: ${d.port}`);
                const DmVoiceUDPSocket = require('./DmVoiceUDPSocket');
                this.connection.udp = new DmVoiceUDPSocket(this.connection, d.ip, d.port, d.ssrc);

                // Send initial DAVE key package to kickstart E2EE
                if (this.connection.dave && this.connection.dave.protocolVersion > 0) {
                    const kp = this.connection.dave.getSerializedKeyPackage();
                    if (kp) this.sendBinaryMessage(26, Buffer.from(kp));
                }

                this.connection.udp.performHolePunch()
                    .then(({ ip, port }) => {
                        this.connection.manager.client.emit('debug', `[DmVoiceUDP] Hole punch success: ${ip}:${port}`);
                        this.send({
                            op: 1, // Select Protocol
                            d: {
                                protocol: 'udp',
                                data: {
                                    address: ip,
                                    port: port,
                                    mode: this.connection.mode
                                }
                            }
                        });
                    })
                    .catch(err => {
                        this.connection.manager.client.emit('debug', `[DmVoiceUDP] Error: ${err.message}`);
                        this.connection.emit('error', err);
                    });
                break;
            case 6: // Heartbeat ACK
                break;
            case 4: // Session Description
                this.connection.manager.client.emit('debug', `[DmVoiceWS] Session Description Received! Value: ${d.mode}`);
                if (!this.connection.udp) {
                    this.connection.manager.client.emit('debug', '[DmVoiceWS] Ignoring stale session description because UDP socket is not available');
                    break;
                }

                this.connection.udp.secretKey = Buffer.from(d.secret_key);
                this.connection.udp.startKeepAlive();

                if (d.dave_protocol_version !== undefined && d.dave_protocol_version > 0) {
                    if (this.connection.dave.protocolVersion !== d.dave_protocol_version) {
                        this.connection.dave.protocolVersion = d.dave_protocol_version;
                        this.connection.dave.reinit();
                    }
                }

                this.secretKeyReady = true;

                this.daveReady = this.connection.dave ? this.connection.dave.ready : true;
                if (this.connection.dave && this.connection.dave.protocolVersion > 0 && !this.connection.dave.ready) {
                    this.connection.manager.client.emit('debug', '[DmVoiceWS] Session key is ready, waiting for DAVE readiness');
                }
                this._checkReady();
                break;
            case 9:
                this.connection.manager.client.emit('debug', `[DmVoiceWS] Invalid Session!`);
                break;
            case 11: // ClientsConnect
                if (d.user_ids) {
                    d.user_ids.forEach(id => this.connection.connectedClients.add(id));
                }
                break;
            case 12: // ClientDisconnect
                if (d.user_id) {
                    this.connection.connectedClients.delete(d.user_id);
                }
                break;
            case 21: // DavePrepareTransition
                const sendReady = this.connection.dave.prepareTransition(d);
                if (sendReady) {
                    this.send({
                        op: 23, // DaveTransitionReady
                        d: { transition_id: d.transition_id }
                    });
                }
                break;
            case 22: // DaveExecuteTransition
                this.connection.dave.executeTransition(d.transition_id);
                break;
            case 24: // DavePrepareEpoch
                this.connection.dave.prepareEpoch(d);
                break;
        }
    }

    _checkReady() {
        if (this.secretKeyReady && !this.readyEmitted) {
            this.readyEmitted = true;

            if (this.connection.dave && this.connection.dave.voicePrivacyCode) {
                this.connection.manager.client.emit('debug', `[DmVoiceWS] DAVE Session Ready! Privacy Code: ${this.connection.dave.voicePrivacyCode}`);
            }

            if (this.connection.dave && this.connection.dave.protocolVersion > 0 && !this.connection.dave.ready) {
                this.connection.manager.client.emit('debug', '[DmVoiceWS] Emitting ready before DAVE handshake completion (raw fallback available)');
            }

            this.connection.emit('ready');
        }
    }

    _onClose(code, reason) {
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        this.emit('close', code, reason);
    }

    destroy() {
        if (this.ws) this.ws.close();
    }
}

module.exports = DmVoiceWebSocket;
