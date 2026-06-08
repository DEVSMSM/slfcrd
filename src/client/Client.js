const BaseClient = require('./BaseClient');
const WebSocketManager = require('../gateway/WebSocketManager');
const GuildManager = require('../managers/GuildManager');
const VoiceManager = require('../managers/VoiceManager');
const ChannelManager = require('../managers/ChannelManager');
const UserManager = require('../managers/UserManager');
const { ClientUser } = require('../structures/User');
const Message = require('../structures/Message');
const { GatewayEvents } = require('../util/Constants');
const { withCause } = require('../util/ErrorUtils');

class Client extends BaseClient {
    constructor(options = {}) {
        super(options);

        // Generate unique fingerprint headers to reduce static client signatures.
        this.uniqueId = this._generateUniqueId();
        this.deviceFingerprint = this._generateDeviceFingerprint();

        this.options.headers = {
            ...this.options.headers,
            'X-Device-ID': this.options.headers['X-Device-ID'] || this.deviceFingerprint,
            'X-Fingerprint': this.options.headers['X-Fingerprint'] || this.uniqueId
        };

        this.ws = new WebSocketManager(this);
        this.guilds = new GuildManager(this);
        this.channels = new ChannelManager(this);
        this.users = new UserManager(this);
        this.voice = new VoiceManager(this);
        this.user = null;

        this._setupGatewayEvents();
    }

    async login(token) {
        if (!token || typeof token !== 'string') throw new Error('TOKEN_INVALID');
        this.token = token.replace(/^(Bot|Bearer)\s*/i, '');

        this.emit('debug', 'Attempting to fetch client profile...');

        try {
            const data = await this.rest.get('/users/@me');
            this.user = new ClientUser(this, data);
            this.users.set(this.user.id, this.user);

            this.emit('debug', `Token verified for ${this.user.tag}. Connecting to WebSocket...`);
            this.ws.connect();
            return this.token;
        } catch (error) {
            const wrapped = withCause('Failed to login', error);
            this.emit('error', wrapped);
            throw wrapped;
        }
    }

    _setupGatewayEvents() {
        this.ws.on('ready', (data) => {
            if (data.user) {
                this.user = new ClientUser(this, data.user);
                this.users.set(this.user.id, this.user);
            }

            if (data.guilds) {
                data.guilds.forEach(g => {
                    this.guilds.add(g, true);
                });
            }

            if (Array.isArray(data.private_channels)) {
                data.private_channels.forEach(channel => {
                    this.channels.add(channel, true);
                });
            }
            
            this.emit('ready');
        });

        this.ws.on('event', (event, data) => {
            switch (event) {
                case GatewayEvents.MessageCreate: {
                    if (data.channel_id) {
                        this.channels.add({
                            id: data.channel_id,
                            guild_id: data.guild_id,
                            type: data.type
                        }, true);
                    }
                    const message = new Message(this, data);
                    this.emit('messageCreate', message);
                    break;
                }
                case GatewayEvents.MessageUpdate: {
                    if (data.channel_id) {
                        this.channels.add({
                            id: data.channel_id,
                            guild_id: data.guild_id,
                            type: data.type
                        }, true);
                    }
                    const message = new Message(this, data);
                    this.emit('messageUpdate', message);
                    break;
                }
                case GatewayEvents.MessageDelete: {
                    this.emit('messageDelete', { id: data.id, channelId: data.channel_id, guildId: data.guild_id });
                    break;
                }
                case GatewayEvents.GuildCreate: {
                    const guild = this.guilds._add(data);
                    this.emit('guildCreate', guild);
                    break;
                }
                case GatewayEvents.GuildDelete: {
                    this.guilds.remove(data.id);
                    this.emit('guildDelete', { id: data.id, unavailable: data.unavailable });
                    break;
                }
                case GatewayEvents.ChannelCreate: {
                    const channel = this.channels.add(data, true);
                    this.emit('channelCreate', channel);
                    break;
                }
                case GatewayEvents.ChannelUpdate: {
                    const channel = this.channels.add(data, true);
                    this.emit('channelUpdate', channel);
                    break;
                }
                case GatewayEvents.ChannelDelete: {
                    const channel = this.channels.remove(data.id);
                    this.emit('channelDelete', channel || { id: data.id, guildId: data.guild_id });
                    break;
                }
                case GatewayEvents.VoiceStateUpdate: {
                    if (!data.guild_id) {
                        this.voice._handleDmVoiceStateUpdate(data);
                    } else {
                        this.voice._handleVoiceStateUpdate(data);
                    }
                    this.emit('voiceStateUpdate', data);
                    break;
                }
                case GatewayEvents.VoiceServerUpdate: {
                    if (!data.guild_id) {
                        this.voice._handleDmVoiceServerUpdate(data);
                    } else {
                        this.voice._handleVoiceServerUpdate(data);
                    }
                    this.emit('voiceServerUpdate', data);
                    break;
                }
                default:
                    this.emit('raw', event, data);
                    break;
            }
        });

        this.ws.on('debug', (msg) => this.emit('debug', msg));
        this.ws.on('error', (err) => this.emit('error', err));
    }

    /**
     * Generate a unique device fingerprint
     * @returns {string}
     */
    _generateDeviceFingerprint() {
        const randomBytes = Buffer.alloc(16);
        for (let i = 0; i < 16; i++) {
            randomBytes[i] = Math.floor(Math.random() * 256);
        }
        return randomBytes.toString('hex');
    }

    /**
     * Generate a unique client ID
     * @returns {string}
     */
    _generateUniqueId() {
        return Buffer.from(Math.random().toString()).toString('base64').substring(0, 32);
    }
}

module.exports = Client;
