const prism = require('prism-media');
const { EventEmitter } = require('events');
const crypto = require('crypto');

let ffmpegPath;
try {
    ffmpegPath = require('ffmpeg-static');
} catch {
    ffmpegPath = 'ffmpeg'; // Fall back to system ffmpeg
}

prism.FFmpeg.getInfo = () => ({
    command: ffmpegPath,
    info: 'ffmpeg',
    version: '5.2.0'
});

const FRAME_LENGTH = 20;
const FRAME_SIZE = 960; // 48000Hz / 50fps

class DmAudioPlayer extends EventEmitter {
    constructor(connection) {
        super();
        this.connection = connection;
        this.sequence = 0;
        this.timestamp = 0;
        this.isPlaying = false;
        this.isPaused = false;
        this.nonce = 0;
        this.nonceBuffer = Buffer.alloc(12);
        this.ff = null;
        this.opus = null;
        this.dispatchTimer = null;
        this.frameQueue = [];
        this.packetsSent = 0;
        this.volume = 1.0; // 1.0 = 100% volume
        this.playbackQueue = [];
        this.currentResource = null;
        this.playbackStartTime = 0;
        this.pauseTime = 0;
        this.totalPausedTime = 0;
        this._daveWaitStart = 0;
        this._rawFallbackForPlayback = false;
        this._firstFrameLogged = false;
        this._transportNotReadyLogged = false;
        const voiceOptions = this.connection?.manager?.client?.options?.voice || {};
        this._forceRawPayload = voiceOptions.forceRawPayload !== false;
    }

    _isTransportReady() {
        const ready = Boolean(
            this.connection &&
            this.connection.vws &&
            this.connection.vws.ws &&
            this.connection.vws.ws.readyState === 1 &&
            this.connection.udp &&
            typeof this.connection.udp.ssrc === 'number' &&
            this.connection.udp.secretKey
        );
        if (!ready && this.isPlaying && !this._transportNotReadyLogged) {
            this._transportNotReadyLogged = true;
            this.connection.manager.client.emit('debug', '[DmAudioPlayer] Transport not ready - waiting for voice connection');
        }
        return ready;
    }

    _sendSpeakingState(speaking) {
        if (!this.connection || !this.connection.vws || !this.connection.udp) return;

        try {
            this.connection.vws.send({
                op: 5,
                d: { speaking, delay: 0, ssrc: this.connection.udp.ssrc }
            });
        } catch (error) { /* ignore */ }
    }

    play(fileOrStream, options = {}) {
        if (this.isPlaying) {
            this.connection.manager.client.emit('debug', '[DmAudioPlayer] Already playing, ignoring play() call');
            return;
        }
        this.isPlaying = true;
        this.sequence = 0;
        this.timestamp = 0;
        this.nonce = 0;
        this.packetsSent = 0;
        this.frameQueue = [];
        this._daveWaitStart = 0;
        this._rawFallbackForPlayback = false;
        this._firstFrameLogged = false;

        if (this._forceRawPayload) {
            this._rawFallbackForPlayback = true;
            this.connection.manager.client.emit('debug', '[DmAudioPlayer] forceRawPayload enabled, using raw voice payload');
        }

        const { volume = this.volume } = options;
        this.connection.manager.client.emit('debug', `[DmAudioPlayer] Using volume: ${volume}`);
        this.connection.manager.client.emit('debug', '[DmAudioPlayer] play() called');
        this.emit('play');

        this._sendSpeakingState(1);

        const transcoder = new prism.FFmpeg({
            args: [
                '-analyzeduration', '0',
                '-loglevel', '0',
                '-filter:a', `volume=${volume}`,
                '-f', 's16le',
                '-ar', '48000',
                '-ac', '2'
            ]
        });

        const opusEncoder = new prism.opus.Encoder({ rate: 48000, channels: 2, frameSize: FRAME_SIZE });

        this.ff = transcoder;
        this.opus = opusEncoder;

        if (typeof fileOrStream === 'string') {
            const fs = require('fs');
            this.stream = fs.createReadStream(fileOrStream);
        } else {
            this.stream = fileOrStream;
        }

        this.stream.pipe(transcoder).pipe(opusEncoder);

        // Collect opus frames into the queue
        opusEncoder.on('data', (frame) => {
            this.frameQueue.push(frame);
            if (!this._firstFrameLogged) {
                this._firstFrameLogged = true;
                this.connection.manager.client.emit('debug', '[DmAudioPlayer] Opus frame received');
            }
        });
        opusEncoder.once('end', () => { this._streamDone = true; });
        transcoder.on('error', (err) => {
            this.connection.manager.client.emit('debug', `[DmAudioPlayer] FFmpeg error: ${err.message}`);
            this.emit('error', new Error(`FFmpeg error: ${err.message}`));
        });
        this.stream.on('error', (err) => {
            this.connection.manager.client.emit('debug', `[DmAudioPlayer] Stream error: ${err.message}`);
            this.emit('error', err);
        });

        this._streamDone = false;

        // Use setInterval at 5ms for tight polling, but only send when it's time
        const startTime = process.hrtime.bigint();
        let nextFrameTime = 0;

        this.dispatchTimer = setInterval(() => {
            if (!this.isPlaying) return;

            const elapsedMs = Number(process.hrtime.bigint() - startTime) / 1e6;

            if (!this._isTransportReady()) {
                if (this._streamDone && this.frameQueue.length === 0) {
                    this.connection.manager.client.emit('debug', `[DmAudioPlayer] Finished. Sent ${this.packetsSent} packets.`);
                    this.stop();
                }
                return;
            }

            // Transport is ready, ensure we have a valid nextFrameTime
            if (nextFrameTime === 0) {
                nextFrameTime = elapsedMs;
            }

            // Send all frames that are due
            while (elapsedMs >= nextFrameTime) {
                if (this.frameQueue.length === 0) {
                    if (this._streamDone) {
                        this.connection.manager.client.emit('debug', `[DmAudioPlayer] Finished. Sent ${this.packetsSent} packets.`);
                        this.stop();
                    }
                    return;
                }

                const frame = this.frameQueue.shift();
                const sent = this._sendPacket(frame);
                if (!sent) {
                    this.frameQueue.unshift(frame);
                    return;
                }
                nextFrameTime += FRAME_LENGTH;
            }
        }, 5);
    }

    _sendPacket(buffer) {
        if (!this._isTransportReady()) {
            return false;
        }

        const header = Buffer.alloc(12);
        header[0] = 0x80;
        header[1] = 0x78;
        header.writeUInt16BE(this.sequence, 2);
        header.writeUInt32BE(this.timestamp, 4);
        header.writeUInt32BE(this.connection.udp.ssrc, 8);

        let opusPacket = buffer;
        if (
            this.connection.dave &&
            this.connection.dave.protocolVersion > 0 &&
            !this._forceRawPayload &&
            !this._rawFallbackForPlayback
        ) {
            if (this.connection.dave.ready) {
                try {
                    opusPacket = this.connection.dave.encryptOpus(buffer);
                } catch (err) {
                    this.connection.manager.client.emit('debug', `[DmAudioPlayer] DAVE Encryption Error: ${err}`);
                    return false;
                }
            } else {
                if (!this._daveWaitStart) {
                    this._daveWaitStart = Date.now();
                }

                const waitedMs = Date.now() - this._daveWaitStart;
                if (waitedMs < 400) {
                    return false;
                }

                this._rawFallbackForPlayback = true;
                this.connection.manager.client.emit(
                    'debug',
                    `[DmAudioPlayer] DAVE not ready after ${waitedMs}ms, falling back to raw voice payload for this playback`
                );
            }
        }

        this.nonce++;
        if (this.nonce > 0xFFFFFFFF) this.nonce = 0;
        this.nonceBuffer.writeUInt32BE(this.nonce, 0);
        const noncePadding = this.nonceBuffer.subarray(0, 4);

        try {
            const cipher = crypto.createCipheriv('aes-256-gcm', this.connection.udp.secretKey, this.nonceBuffer);
            cipher.setAAD(header);
            const encrypted = Buffer.concat([
                cipher.update(opusPacket),
                cipher.final(),
                cipher.getAuthTag()
            ]);
            this.connection.udp.send(Buffer.concat([header, encrypted, noncePadding]));
            this.packetsSent++;
            if (this.packetsSent % 100 === 0) {
                const daveStatus = this.connection.dave && this.connection.dave.ready && !this._rawFallbackForPlayback ? 'E2EE' : 'RAW';
                this.connection.manager.client.emit('debug', `[DmAudioPlayer] Sent ${this.packetsSent} packets (${daveStatus})`);
            }
        } catch (err) {
            this.connection.manager.client.emit('debug', `[DmAudioPlayer] Encryption Error: ${err}`);
            return false;
        }

        this.sequence = (this.sequence + 1) & 0xFFFF;
        this.timestamp = (this.timestamp + FRAME_SIZE) >>> 0;
        return true;
    }

    stop() {
        if (!this.isPlaying) return;
        this.isPlaying = false;

        if (this.dispatchTimer) { clearInterval(this.dispatchTimer); this.dispatchTimer = null; }
        if (this.ff) this.ff.destroy();
        if (this.opus) this.opus.destroy();
        if (this.stream && this.stream.destroy) this.stream.destroy();

        this._sendSpeakingState(0);

        this.connection.manager.client.emit('debug', `[DmAudioPlayer] Stopped playback after ${this.packetsSent} packets`);
        this.emit('finish');
    }

    /**
     * Set the playback volume.
     * @param {number} volumePercent - Volume percentage where 100 = 100% (original volume, multiplier 1.0),
     *                                  50 = 50% (half volume), 200 = 200% (double), etc.
     */
    setVolume(volumePercent) {
        this.volume = volumePercent / 100;
    }

    /**
     * Pause audio playback
     * @returns {boolean} True if paused, false if already paused or not playing
     */
    pause() {
        if (!this.isPlaying || this.isPaused) return false;

        this.isPaused = true;
        this.pauseTime = Date.now();

        // Stop sending packets while paused
        if (this.dispatchTimer) {
            clearInterval(this.dispatchTimer);
            this.dispatchTimer = null;
        }

        // Tell Discord we're not speaking while paused
        this._sendSpeakingState(0);

        this.emit('pause');
        this.connection.manager.client.emit('debug', '[DmAudioPlayer] Playback paused');
        return true;
    }

    /**
     * Resume paused audio playback
     * @returns {boolean} True if resumed, false if not paused or not playing
     */
    resume() {
        if (!this.isPlaying || !this.isPaused) return false;

        this.isPaused = false;
        this.totalPausedTime += Date.now() - this.pauseTime;

        // Restart the dispatch timer
        const startTime = process.hrtime.bigint();
        let nextFrameTime = 0;

        this.dispatchTimer = setInterval(() => {
            if (!this.isPlaying || this.isPaused) return;

            const elapsedMs = Number(process.hrtime.bigint() - startTime) / 1e6;

            if (!this._isTransportReady()) {
                if (this._streamDone && this.frameQueue.length === 0) {
                    this.connection.manager.client.emit('debug', `[DmAudioPlayer] Finished. Sent ${this.packetsSent} packets.`);
                    this.stop();
                }
                return;
            }

            if (nextFrameTime === 0) {
                nextFrameTime = elapsedMs;
            }

            while (elapsedMs >= nextFrameTime) {
                if (this.frameQueue.length === 0) {
                    if (this._streamDone) {
                        this.connection.manager.client.emit('debug', `[DmAudioPlayer] Finished. Sent ${this.packetsSent} packets.`);
                        this.stop();
                    }
                    return;
                }

                const frame = this.frameQueue.shift();
                const sent = this._sendPacket(frame);
                if (!sent) {
                    this.frameQueue.unshift(frame);
                    return;
                }
                nextFrameTime += FRAME_LENGTH;
            }
        }, 5);

        this._sendSpeakingState(1);

        this.emit('resume');
        this.connection.manager.client.emit('debug', '[DmAudioPlayer] Playback resumed');
        return true;
    }

    /**
     * Add audio to the playback queue
     * @param {string|import('stream').Readable} fileOrStream - File path or stream to play
     * @param {Object} options - Play options (volume, etc.)
     */
    queue(fileOrStream, options = {}) {
        this.playbackQueue.push({ fileOrStream, options });
        this.connection.manager.client.emit('debug', `[DmAudioPlayer] Added to queue, queue length: ${this.playbackQueue.length}`);

        // If not currently playing, start playing from queue
        if (!this.isPlaying && this.playbackQueue.length === 1) {
            this._playNextInQueue();
        }
    }

    /**
     * Skip to the next item in the queue
     */
    skip() {
        if (this.playbackQueue.length === 0) {
            this.stop();
            return;
        }

        this.stop();
        this.playbackQueue.shift(); // Remove current item

        if (this.playbackQueue.length > 0) {
            this._playNextInQueue();
        }
    }

    /**
     * Clear the playback queue
     */
    clearQueue() {
        this.playbackQueue = [];
        this.connection.manager.client.emit('debug', '[DmAudioPlayer] Queue cleared');
    }

    /**
     * Play the next item in the queue
     * @private
     */
    _playNextInQueue() {
        if (this.playbackQueue.length === 0) return;

        const next = this.playbackQueue[0];
        this.play(next.fileOrStream, next.options);

        // When current playback finishes, play next in queue
        this.once('finish', () => {
            this.playbackQueue.shift(); // Remove the finished item
            if (this.playbackQueue.length > 0) {
                this._playNextInQueue();
            }
        });
    }

    /**
     * Get queue information
     * @returns {Object} Queue information
     */
    getQueueInfo() {
        return {
            current: this.currentResource,
            queue: this.playbackQueue.map(item => ({
                source: typeof item.fileOrStream === 'string' ? item.fileOrStream : 'stream',
                options: item.options
            })),
            isPlaying: this.isPlaying,
            isPaused: this.isPaused,
            volume: this.volume * 100 // Convert back to percentage
        };
    }
}

module.exports = DmAudioPlayer;
