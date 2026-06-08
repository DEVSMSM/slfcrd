const { EventEmitter } = require('events');
const DmVoiceWebSocket = require('./DmVoiceWebSocket');
const DmAudioPlayer = require('./DmAudioPlayer');
const DaveSession = require('./DaveSession');

class DmVoiceConnection extends EventEmitter {
    constructor(manager, channelId) {
        super();
        this.manager = manager;
        this.channelId = channelId;
        this.guildId = null;
        this.isDm = true;

        this.session_id = null;
        this.token = null;
        this.endpoint = null;

        this.vws = null;
        this.udp = null;
        this.player = null;
        this.mode = 'aead_aes256_gcm_rtpsize';
        this.connectedClients = new Set();
        this.manualDestroy = false;
        this._readyHookAttached = false;

        const voiceOptions = this.manager.client.options.voice || {};
        this.dave = new DaveSession(0, this.manager.client.user.id, this.channelId, {
            debug: Boolean(voiceOptions.daveDebug),
            logger: (message) => this.manager.client.emit('debug', message)
        });

        this.dave.on('keyPackage', (kp) => {
            if (this.vws) this.vws.sendBinaryMessage(26, Buffer.from(kp));
        });
        this.dave.on('invalidateTransition', (tid) => {
            if (this.vws) this.vws.send({ op: 31, d: { transition_id: tid } });
        });
    }

    _getVoiceWebSocketUrl() {
        if (!this.endpoint || typeof this.endpoint !== 'string') {
            return null;
        }

        const cleanEndpoint = this.endpoint.replace(/^wss?:\/\//, '');
        return `wss://${cleanEndpoint}/?v=9`;
    }

    _sendSpeakingIfPlaying() {
        if (!this.player || !this.player.isPlaying) {
            return;
        }

        if (!this.vws || !this.vws.ws || this.vws.ws.readyState !== 1 || !this.udp) {
            return;
        }

        try {
            this.vws.send({
                op: 5,
                d: { speaking: 1, delay: 0, ssrc: this.udp.ssrc }
            });
        } catch (error) {
            this.manager.client.emit('debug', `[DmVoiceConnection] Failed to re-announce speaking state: ${error.message}`);
        }
    }

    _connectIfReady() {
        this.manager.client.emit('debug', `[DmVoiceConnection] _connectIfReady: session_id=${!!this.session_id}, token=${!!this.token}, endpoint=${!!this.endpoint}`);

        if (!this.session_id || !this.token || !this.endpoint) {
            return;
        }

        const wsURL = this._getVoiceWebSocketUrl();
        if (!wsURL) {
            return;
        }

        if (this.vws && this.vws.ws) {
            const state = this.vws.ws.readyState;
            const sameEndpoint = this.vws.url === wsURL;

            // CONNECTING or OPEN
            if ((state === 0 || state === 1) && sameEndpoint) {
                return;
            }

            // Endpoint changed while transport is still active, recycle it.
            if (state === 0 || state === 1) {
                this.vws.destroy();
            }

            // CLOSING/CLOSED stale transport can be replaced.
            this.vws = null;
        }

        this.vws = new DmVoiceWebSocket(this, wsURL);

        this.vws.on('error', (err) => {
            this.manager.client.emit('debug', `[DmVoiceConnection] WebSocket error: ${err.message}`);
            this.emit('error', err);
        });

        this.vws.on('close', (code, reason) => {
            this.manager.client.emit('debug', `[DmVoiceConnection] WebSocket closed ${code || ''} ${reason || ''}`.trim());

            if (this.udp) {
                this.udp.destroy();
                this.udp = null;
            }

            this.vws = null;

            const recoverable = !this.manualDestroy && Boolean(this.session_id);
            const info = {
                code,
                reason,
                recoverable,
                moved: false,
                guildId: this.guildId,
                channelId: this.channelId
            };

            this.emit('disconnect', info);
        });

        this.vws.connect();

        if (!this._readyHookAttached) {
            this._readyHookAttached = true;
            this.once('ready', () => {
                this._readyHookAttached = false;

                if (!this.player) {
                    this.player = new DmAudioPlayer(this);
                    this.manager.client.emit('debug', `[DmVoiceConnection] Player initialized`);

                    this.player.on('play', () => {
                        this.manager.client.emit('audioPlayerStart', {
                            guildId: this.guildId,
                            channelId: this.channelId,
                            isDm: this.isDm
                        });
                    });

                    this.player.on('finish', () => {
                        this.manager.client.emit('audioPlayerFinish', {
                            guildId: this.guildId,
                            channelId: this.channelId,
                            isDm: this.isDm
                        });
                    });

                    this.player.on('error', (err) => {
                        this.manager.client.emit('audioPlayerError', {
                            guildId: this.guildId,
                            channelId: this.channelId,
                            isDm: this.isDm,
                            error: err
                        });
                    });
                } else {
                    this.manager.client.emit('debug', `[DmVoiceConnection] Voice transport reconnected`);

                    if (this.player.isPlaying && this.vws && this.udp) {
                        try {
                            this.vws.send({
                                op: 5,
                                d: { speaking: 1, delay: 0, ssrc: this.udp.ssrc }
                            });
                        } catch (error) { /* ignore */ }
                    }
                }
            });
        }
    }

    destroy() {
        this.manualDestroy = true;

        if (this.vws) this.vws.destroy();
        if (this.udp) this.udp.destroy();

        this.vws = null;
        this.udp = null;

        if (this.player) {
            this.player.stop();
            this.player = null;
        }

        this.emit('destroyed');
    }
}

module.exports = DmVoiceConnection;
