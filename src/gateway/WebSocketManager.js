const WebSocket = require('ws');
const { EventEmitter } = require('events');
const { GatewayOpcodes, GatewayEvents, Defaults, PresenceStatus } = require('../util/Constants');

class WebSocketManager extends EventEmitter {
    constructor(client) {
        super();
        this.client = client;
        this.ws = null;
        this.gatewayURL = Defaults.GatewayURL;
        
        this.heartbeatInterval = null;
        this.sequence = null;
        this.sessionID = null;
        this.reconnectAttempts = 0;
        this.shouldReconnect = true;
    }

    connect() {
        if (!this.client.token) throw new Error('NO_TOKEN_PROVIDED');

        this.shouldReconnect = true;
        this.ws = new WebSocket(this.gatewayURL);

        this.ws.on('open', () => this._onOpen());
        this.ws.on('message', (data) => this._onMessage(data));
        this.ws.on('close', (code, reason) => this._onClose(code, reason));
        this.ws.on('error', (err) => this._onError(err));
    }

    send(packet) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(packet));
        }
    }

    _onOpen() {
        this.reconnectAttempts = 0;
        this.emit('debug', 'WebSocket Connection Opened');
    }

    _onMessage(data) {
        let payload;
        try {
            payload = JSON.parse(data.toString());
        } catch (error) {
            this.emit('error', new Error(`Invalid gateway payload: ${error.message}`));
            return;
        }

        this.emit('raw', payload);

        const { t: event, s: sequence, op: opCode, d: eventData } = payload;

        if (sequence) this.sequence = sequence;

        switch (opCode) {
            case GatewayOpcodes.Hello:
                if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
                this.heartbeatInterval = setInterval(() => {
                    this.send({ op: GatewayOpcodes.Heartbeat, d: this.sequence });
                }, eventData.heartbeat_interval);

                this.send({
                    op: GatewayOpcodes.Identify,
                    d: {
                        token: this.client.token,
                        capabilities: this.client.options.ws.capabilities,
                        properties: {
                            os: this.client.options.os,
                            browser: this.client.options.browser,
                            device: this.client.options.device,
                            system_locale: this.client.options.system_locale,
                            browser_user_agent: this.client.options.browser_user_agent,
                            browser_version: this.client.options.browser_version,
                            os_version: this.client.options.os_version,
                            referrer: '',
                            referring_domain: '',
                            referring_domain_current: '',
                            release_channel: this.client.options.release_channel,
                            client_build_number: this.client.options.client_build_number,
                            client_event_source: null
                        },
                        presence: {
                            status: PresenceStatus.Online,
                            since: 0,
                            activities: [],
                            afk: false
                        },
                        compress: false,
                        client_state: {
                            guild_versions: {},
                            highest_last_message_id: '0',
                            read_state_version: 0,
                            user_guild_settings_version: -1,
                            user_settings_version: -1,
                            private_channels_version: '0',
                            api_code_version: 0
                        }
                    }
                });
                break;
            case GatewayOpcodes.HeartbeatAck:
                this.emit('debug', 'Heartbeat acknowledged');
                break;
            case GatewayOpcodes.Dispatch:
                this._handleEvent(event, eventData);
                break;
            case GatewayOpcodes.Reconnect:
                this._reconnect();
                break;
            case GatewayOpcodes.InvalidSession:
                this._reconnect(eventData);
                break;
            default:
                this.emit('debug', `Unhandled gateway opcode: ${opCode}`);
                break;
        }
    }

    _handleEvent(event, data) {
        if (event === GatewayEvents.Ready) {
            this.sessionID = data.session_id;
            this.emit('ready', data);
        } else {
            this.emit('event', event, data);
        }
    }

    _onClose(code, reason) {
        this.emit('debug', `WebSocket Closed: ${code} - ${reason}`);
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);

        if (!this.shouldReconnect) {
            return;
        }

        const delay = Math.min(
            Defaults.ReconnectBaseDelay * (2 ** this.reconnectAttempts),
            Defaults.ReconnectMaxDelay
        );

        this.reconnectAttempts += 1;
        setTimeout(() => {
            this.emit('debug', `Attempting reconnect in ${delay}ms...`);
            this.connect();
        }, delay);
    }

    _onError(error) {
        this.emit('error', error);
    }

    _reconnect(resumePath = false) {
        this.emit('debug', `Gateway reconnect requested${resumePath ? ' (session invalid)' : ''}`);
        if (this.ws) this.ws.close();
    }

    disconnect() {
        this.shouldReconnect = false;
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);

        if (this.ws) {
            this.ws.close();
        }
    }
}

module.exports = WebSocketManager;
