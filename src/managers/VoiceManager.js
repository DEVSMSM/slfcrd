const { EventEmitter } = require('events');
const GuildVoiceBackend = require('../voice/GuildVoiceBackend');
const DmVoiceConnection = require('../voice/DmVoiceConnection');
const Collection = require('../util/Collection');
const { ChannelTypes } = require('../util/Constants');
const { withCause } = require('../util/ErrorUtils');

/**
 * Manages voice connections for the client
 * @extends EventEmitter
 */
class VoiceManager extends EventEmitter {
    constructor(client) {
        super();
        this.client = client;
        
        /**
         * Guild voice connections
         * @type {Collection<string, GuildVoiceBackend>}
         */
        this.connections = new Collection();
        
        /**
         * DM voice connections
         * @type {Collection<string, DmVoiceConnection>}
         */
        this.dmConnections = new Collection();
        
        /**
         * Internal adapters for @discordjs/voice
         * @private
         */
        this._guildAdapters = new Collection();
    }

    /**
     * Cache of guild voice connections
     */
    get cache() {
        return this.connections;
    }

    /**
     * Joins a voice channel in a guild
     * @param {string} guildId 
     * @param {string} channelId 
     * @param {Object} [options={}]
     * @returns {Promise<GuildVoiceBackend>}
     */
    async joinChannel(guildId, channelId, options = {}) {
        if (!guildId || typeof guildId !== 'string') {
            throw new Error('Invalid guild ID provided');
        }

        if (!channelId || typeof channelId !== 'string') {
            throw new Error('Invalid channel ID provided');
        }

        await this._validateGuildVoiceChannel(guildId, channelId);
        
        const existing = this.connections.get(guildId);
        if (existing) {
            if (existing.channelId === channelId) {
                return existing;
            }

            this.client.emit('debug', `[VoiceManager] Moving channel in guild ${guildId}: ${existing.channelId} -> ${channelId}`);
            await existing.moveTo(channelId);
            return existing;
        }

        const connectTimeout = options.timeout || this.client.options.voice.connectTimeout || 30000;
        
        const backend = new GuildVoiceBackend(
            this,
            guildId,
            channelId,
            this._createGuildAdapterCreator(guildId)
        );

        this.connections.set(guildId, backend);
        this.client.emit('debug', `[VoiceManager] Joining channel ${channelId} in guild ${guildId}`);

        this._bindGuildEvents(backend, guildId);

        try {
            await backend.join(connectTimeout);
            return backend;
        } catch (error) {
            this.connections.delete(guildId);
            throw withCause(`Failed to join voice channel ${channelId} in guild ${guildId}`, error);
        }
    }

    /**
     * Leaves a voice channel in a guild
     * @param {string} guildId 
     */
    leaveChannel(guildId) {
        const connection = this.connections.get(guildId);
        if (connection) {
            connection.destroy();
            this.connections.delete(guildId);
            this._guildAdapters.delete(guildId);
        }
    }

    /**
     * Joins a DM voice call
     * @param {string} channelId 
     * @returns {Promise<DmVoiceConnection>}
     */
    async joinDmChannel(channelId) {
        if (this.dmConnections.has(channelId)) {
            return this.dmConnections.get(channelId);
        }

        const connection = new DmVoiceConnection(this, channelId);
        this.dmConnections.set(channelId, connection);
        this.client.emit('debug', `[VoiceManager] Joining DM channel ${channelId}`);

        this._bindDmEvents(connection, channelId);

        // Send OP 4 for DM voice (no guild_id)
        this.client.ws.send({
            op: 4,
            d: {
                guild_id: null,
                channel_id: channelId,
                self_mute: false,
                self_deaf: false
            }
        });

        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                connection.destroy();
                this.dmConnections.delete(channelId);
                reject(new Error('DM Voice connection timeout (15s)'));
            }, 15000);

            const onReady = () => {
                clearTimeout(timeout);
                resolve(connection);
            };

            const onError = (err) => {
                clearTimeout(timeout);
                this.dmConnections.delete(channelId);
                reject(err);
            };

            connection.once('ready', onReady);
            connection.once('error', onError);
        });
    }

    /**
     * Leaves a DM voice call
     * @param {string} channelId 
     */
    leaveDmChannel(channelId) {
        const connection = this.dmConnections.get(channelId);
        if (connection) {
            connection.destroy();
            this.dmConnections.delete(channelId);
            
            this.client.ws.send({
                op: 4,
                d: {
                    guild_id: null,
                    channel_id: null,
                    self_mute: false,
                    self_deaf: false
                }
            });
        }
    }

    /**
     * Plays audio in a DM voice call
     * @param {string} channelId 
     * @param {string|import('stream').Readable} fileOrStream 
     * @param {Object} [options={}] 
     * @returns {Promise<void>}
     */
    async playDmAudio(channelId, fileOrStream, options = {}) {
        const connection = this.dmConnections.get(channelId);
        if (!connection) throw new Error(`Not connected to DM channel ${channelId}`);
        if (!connection.player) throw new Error('DM Voice connection not ready');

        return new Promise((resolve, reject) => {
            connection.player.once('finish', resolve);
            connection.player.once('error', reject);
            connection.player.play(fileOrStream, options);
        });
    }

    /**
     * Starts streaming in a DM voice call
     * @param {string} channelId 
     * @param {string} [streamType='screen'] 
     */
    async streamInDm(channelId, streamType = 'screen') {
        const connection = this.dmConnections.get(channelId);
        if (!connection) throw new Error(`Not connected to DM channel ${channelId}`);
        if (!connection.vws) throw new Error('DM Voice connection not ready');

        connection.vws.send({
            op: 5,
            d: {
                speaking: 4, // VIDEO flag
                delay: 0,
                ssrc: connection.udp ? connection.udp.ssrc : 0
            }
        });

        this.client.emit('dmStreamStarted', { channelId, streamType });
    }

    /**
     * Stops streaming in a DM voice call
     * @param {string} channelId 
     */
    async stopStreamInDm(channelId) {
        const connection = this.dmConnections.get(channelId);
        if (!connection) throw new Error(`Not connected to DM channel ${channelId}`);

        if (connection.vws) {
            connection.vws.send({
                op: 5,
                d: {
                    speaking: 0,
                    delay: 0,
                    ssrc: connection.udp ? connection.udp.ssrc : 0
                }
            });
        }

        this.client.emit('dmStreamStopped', { channelId });
    }

    /**
     * Sets volume for DM audio playback
     * @param {string} channelId 
     * @param {number} volumePercent 
     */
    setDmVolume(channelId, volumePercent) {
        const connection = this.dmConnections.get(channelId);
        if (!connection || !connection.player) throw new Error(`Not connected to DM channel ${channelId}`);
        connection.player.setVolume(volumePercent);
    }

    /**
     * Internal adapter creator for @discordjs/voice
     * @private
     */
    _createGuildAdapterCreator(guildId) {
        return (methods) => {
            this._guildAdapters.set(guildId, methods);

            return {
                sendPayload: (payload) => {
                    try {
                        const gateway = this.client.ws;
                        if (!gateway || gateway.ws?.readyState !== 1) return false;
                        
                        // Ensure guild_id is present
                        if (payload.op === 4 && payload.d) {
                            payload.d.guild_id = guildId;
                        }
                        
                        gateway.send(payload);
                        return true;
                    } catch (error) {
                        return false;
                    }
                },
                destroy: () => {
                    this._guildAdapters.delete(guildId);
                }
            };
        };
    }

    _bindGuildEvents(backend, guildId) {
        backend.on('ready', () => {
            this.client.emit('voiceConnectionReady', backend);
        });

        backend.on('disconnect', (info) => {
            this.client.emit('voiceConnectionDisconnected', { guildId, ...info });
        });

        backend.on('error', (error) => {
            this.client.emit('voiceConnectionError', { guildId, error });
        });

        backend.on('destroyed', () => {
            this.connections.delete(guildId);
            this.client.emit('voiceConnectionDestroyed', { guildId });
        });
    }

    _bindDmEvents(connection, channelId) {
        connection.on('ready', () => {
            this.client.emit('dmVoiceConnectionReady', connection);
        });

        connection.on('disconnect', (info) => {
            this.client.emit('dmVoiceConnectionDisconnected', { channelId, ...info });
        });

        connection.on('error', (error) => {
            this.client.emit('dmVoiceConnectionError', { channelId, error });
        });

        connection.on('destroyed', () => {
            this.dmConnections.delete(channelId);
            this.client.emit('dmVoiceConnectionDestroyed', { channelId });
        });
    }

    _handleVoiceStateUpdate(data) {
        if (data.user_id !== this.client.user.id) return;

        if (data.guild_id) {
            const adapter = this._guildAdapters.get(data.guild_id);
            if (adapter) adapter.onVoiceStateUpdate(data);
            
            const connection = this.connections.get(data.guild_id);
            if (connection) {
                if (data.channel_id === null) {
                    this.client.emit('debug', `[VoiceManager] Left voice channel in guild ${data.guild_id}`);
                    connection.destroy();
                } else if (connection.channelId !== data.channel_id) {
                    this.client.emit('voiceChannelMove', {
                        guildId: data.guild_id,
                        fromChannelId: connection.channelId,
                        toChannelId: data.channel_id
                    });
                    connection.channelId = data.channel_id;
                }
            }
        } else {
            // DM Voice
            const channelId = data.channel_id;
            const connection = this.dmConnections.get(channelId) || Array.from(this.dmConnections.values()).find(c => c.session_id === data.session_id);
            
            if (connection) {
                if (data.channel_id === null) {
                    connection.destroy();
                } else {
                    connection.session_id = data.session_id;
                    connection._connectIfReady();
                }
            }
        }
    }

    _handleVoiceServerUpdate(data) {
        if (data.guild_id) {
            const adapter = this._guildAdapters.get(data.guild_id);
            if (adapter) adapter.onVoiceServerUpdate(data);
        } else {
            // DM Voice - channel_id is usually provided in the payload for DMs
            const channelId = data.channel_id;
            const connection = this.dmConnections.get(channelId);
            if (connection) {
                connection.token = data.token;
                connection.endpoint = data.endpoint;
                connection._connectIfReady();
            }
        }
    }

    async _validateGuildVoiceChannel(guildId, channelId) {
        const channelData = await this.client.rest.get(`/channels/${channelId}`);
        if (!channelData) throw new Error(`Voice channel ${channelId} not found`);
        if (channelData.guild_id !== guildId) throw new Error(`Channel ${channelId} does not belong to guild ${guildId}`);

        const isVoiceChannel = channelData.type === ChannelTypes.GuildVoice || channelData.type === ChannelTypes.GuildStageVoice;
        if (!isVoiceChannel) throw new Error(`Channel ${channelId} is not a voice/stage channel`);

        return channelData;
    }
}

module.exports = VoiceManager;
