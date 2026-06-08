const { EventEmitter } = require('events');
const {
    joinVoiceChannel,
    entersState,
    VoiceConnectionStatus,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    NoSubscriberBehavior,
    StreamType
} = require('@discordjs/voice');

class GuildVoiceBackend extends EventEmitter {
    /**
     * @param {import('../managers/VoiceManager')} manager
     * @param {string} guildId
     * @param {string} channelId
     * @param {Function} adapterCreator
     */
    constructor(manager, guildId, channelId, adapterCreator) {
        super();

        this.manager = manager;
        this.guildId = guildId;
        this.channelId = channelId;
        this.isDm = false;

        this._adapterCreator = adapterCreator;
        this.connection = null;
        this.player = null;
        this.subscription = null;

        // Audio state
        this.isPlaying = false;
        this.isPaused = false;
        this.volume = 1.0;
        this.playbackQueue = [];
        this.currentResource = null;

        // Internal state
        this._destroyed = false;
        this._manualDestroy = false;
        this._moveInProgress = false;
        this._stateHistory = [];
        this._lastError = null;
        this._lastDisconnectInfo = null;

        this._setupConnection(channelId);
        this._setupPlayer();
    }

    _setupConnection(channelId) {
        const voiceOptions = this.manager.client.options.voice || {};

        this.connection = joinVoiceChannel({
            guildId: this.guildId,
            channelId: channelId,
            adapterCreator: this._adapterCreator,
            selfMute: false,
            selfDeaf: false,
            debug: Boolean(voiceOptions.debug)
        });

        this.connection.on('stateChange', (oldState, newState) => {
            this._stateHistory.push({ from: oldState.status, to: newState.status, at: Date.now() });
            if (this._stateHistory.length > 10) this._stateHistory.shift();

            this.manager.client.emit('debug', `[GuildVoiceBackend] Connection state ${oldState.status} -> ${newState.status} (guild ${this.guildId})`);

            if (newState.status === VoiceConnectionStatus.Ready) {
                this._moveInProgress = false;
                this.emit('ready');
            } else if (newState.status === VoiceConnectionStatus.Disconnected) {
                const reason = typeof newState.reason === 'string' ? newState.reason : String(newState.reason || 'disconnected');
                
                this._lastDisconnectInfo = {
                    code: newState.closeCode,
                    reason,
                    recoverable: !this._manualDestroy,
                    moved: this._moveInProgress,
                    at: Date.now()
                };

                this.emit('disconnect', {
                    guildId: this.guildId,
                    channelId: this.channelId,
                    code: newState.closeCode,
                    reason,
                    recoverable: !this._manualDestroy,
                    moved: this._moveInProgress
                });
            } else if (newState.status === VoiceConnectionStatus.Destroyed && !this._destroyed) {
                this._destroyed = true;
                this.emit('destroyed');
            }
        });

        this.connection.on('error', (error) => {
            this._lastError = { message: error.message, at: Date.now() };
            this.emit('error', error);
        });

        this.connection.on('debug', (message) => {
            this.manager.client.emit('debug', `[GuildVoiceBackend:djs] ${message}`);
        });
    }

    _setupPlayer() {
        this.player = createAudioPlayer({
            behaviors: {
                noSubscriber: NoSubscriberBehavior.Pause
            }
        });

        this.subscription = this.connection.subscribe(this.player);

        this.player.on('stateChange', (oldState, newState) => {
            this._handlePlayerStateChange(oldState, newState);
        });

        this.player.on('error', (error) => {
            const message = error.message || String(error);
            this.manager.client.emit('debug', `[GuildVoiceBackend] Player error: ${message}`);
            this.emit('error', error);
        });
    }

    _handlePlayerStateChange(oldState, newState) {
        if (newState.status === AudioPlayerStatus.Playing && oldState.status !== AudioPlayerStatus.Playing) {
            const wasPaused = this.isPaused;
            this.isPlaying = true;
            this.isPaused = false;
            
            if (wasPaused) {
                this.emit('resume');
            } else {
                this.emit('play');
                this.manager.client.emit('audioPlayerStart', { guildId: this.guildId, channelId: this.channelId, isDm: false });
            }
        } else if ((newState.status === AudioPlayerStatus.Paused || newState.status === AudioPlayerStatus.AutoPaused) && this.isPlaying) {
            if (!this.isPaused) {
                this.isPaused = true;
                this.emit('pause');
            }
        } else if (newState.status === AudioPlayerStatus.Idle && oldState.status !== AudioPlayerStatus.Idle) {
            const hadResource = this.currentResource !== null;
            this.currentResource = null;
            this.isPlaying = false;
            this.isPaused = false;

            if (hadResource) {
                this.emit('finish');
                this.manager.client.emit('audioPlayerFinish', { guildId: this.guildId, channelId: this.channelId, isDm: false });
            }

            if (this.playbackQueue.length > 0) {
                this._playNextInQueue();
            }
        }
    }

    /**
     * Waits for the connection to become ready.
     * @param {number} timeoutMs
     * @returns {Promise<this>}
     */
    async join(timeoutMs = 30000) {
        try {
            await entersState(this.connection, VoiceConnectionStatus.Ready, timeoutMs);
            return this;
        } catch (error) {
            this.destroy();
            throw error;
        }
    }

    leave() {
        this.destroy();
    }

    destroy() {
        if (this._destroyed) return;
        this._manualDestroy = true;
        this._destroyed = true;

        if (this.subscription) {
            this.subscription.unsubscribe();
            this.subscription = null;
        }

        if (this.player) {
            this.player.stop(true);
            this.player = null;
        }

        if (this.connection) {
            if (this.connection.state.status !== VoiceConnectionStatus.Destroyed) {
                this.connection.destroy();
            }
            this.connection = null;
        }

        this.emit('destroyed');
    }

    async moveTo(newChannelId) {
        this._moveInProgress = true;
        this.channelId = newChannelId;
        
        this.connection.rejoin({
            channelId: newChannelId,
            selfMute: false,
            selfDeaf: false
        });

        await entersState(this.connection, VoiceConnectionStatus.Ready, 15000);
        return this;
    }

    play(fileOrStream, options = {}) {
        const resource = this._createResource(fileOrStream, options);
        this.currentResource = {
            source: typeof fileOrStream === 'string' ? fileOrStream : 'stream',
            options
        };

        this.player.play(resource);
    }

    _createResource(fileOrStream, options = {}) {
        const volume = Object.prototype.hasOwnProperty.call(options, 'volume')
            ? Number(options.volume) / 100
            : this.volume;

        const resource = createAudioResource(fileOrStream, {
            inlineVolume: true,
            inputType: options.inputType || StreamType.Arbitrary,
            metadata: options.metadata
        });

        if (resource.volume) {
            resource.volume.setVolume(volume);
        }

        return resource;
    }

    stop() {
        this.playbackQueue = [];
        this.player.stop(true);
    }

    pause() {
        return this.player.pause();
    }

    resume() {
        return this.player.unpause();
    }

    queue(fileOrStream, options = {}) {
        this.playbackQueue.push({ fileOrStream, options });
        if (this.player.state.status === AudioPlayerStatus.Idle) {
            this._playNextInQueue();
        }
    }

    _playNextInQueue() {
        if (this.playbackQueue.length === 0) return;
        const next = this.playbackQueue.shift();
        this.play(next.fileOrStream, next.options);
    }

    skip() {
        this.player.stop(true);
    }

    clearQueue() {
        this.playbackQueue = [];
    }

    getQueueInfo() {
        return {
            current: this.currentResource,
            queue: this.playbackQueue.map(i => ({
                source: typeof i.fileOrStream === 'string' ? i.fileOrStream : 'stream',
                options: i.options
            })),
            isPlaying: this.isPlaying,
            isPaused: this.isPaused,
            volume: this.volume * 100
        };
    }

    setVolume(volumePercent) {
        this.volume = volumePercent / 100;
        const resource = this.player.state.resource;
        if (resource && resource.volume) {
            resource.volume.setVolume(this.volume);
        }
    }

    getDiagnosticInfo() {
        return {
            guildId: this.guildId,
            channelId: this.channelId,
            connectionStatus: this.connection ? this.connection.state.status : 'null',
            playerStatus: this.player ? this.player.state.status : 'null',
            isPlaying: this.isPlaying,
            isPaused: this.isPaused,
            volume: this.volume * 100,
            queueLength: this.playbackQueue.length,
            lastDisconnect: this._lastDisconnectInfo,
            lastError: this._lastError,
            stateHistory: this._stateHistory
        };
    }
}

module.exports = GuildVoiceBackend;
