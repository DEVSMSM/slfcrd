const { DAVESession: NativeDAVESession } = require('@snazzah/davey');
const { EventEmitter } = require('events');

class DaveSession extends EventEmitter {
    constructor(protocolVersion, userId, channelId, options = {}) {
        super();
        this.protocolVersion = protocolVersion;
        this.userId = userId;
        this.channelId = channelId;
        this.debug = Boolean(options.debug);
        this.logger = typeof options.logger === 'function' ? options.logger : null;
        this.pendingTransitions = new Map();
        this.session = null;
        this.reinit();
    }

    _log(message) {
        if (!this.debug) return;

        if (this.logger) {
            this.logger(`[DaveSession] ${message}`);
            return;
        }

        console.log(`[DaveSession] ${message}`);
    }

    get ready() {
        return this.session?.ready ?? false;
    }

    get voicePrivacyCode() {
        if (this.protocolVersion === 0) return null;
        return this.session?.voicePrivacyCode ?? null;
    }

    reinit() {
        if (this.protocolVersion > 0) {
            this._log(`Initing session v${this.protocolVersion} for user ${this.userId} in channel ${this.channelId}`);
            if (this.session) {
                this.session.reinit(this.protocolVersion, this.userId, this.channelId);
            } else {
                this.session = new NativeDAVESession(this.protocolVersion, this.userId, this.channelId);
            }
            this.pendingTransitions.set(0, this.protocolVersion);
            this.emit('keyPackage', this.getSerializedKeyPackage());
        }
    }

    prepareTransition(data) {
        this._log(`Preparing transition ${data.transition_id} (v${data.protocol_version})`);
        this.pendingTransitions.set(data.transition_id, data.protocol_version);
        if (data.transition_id === 0) {
            this.executeTransition(0);
            return false;
        }
        return true;
    }

    executeTransition(transitionId) {
        this._log(`Executing transition ${transitionId}`);
        if (!this.pendingTransitions.has(transitionId)) {
            this._log(`Warning: Transition ${transitionId} not found in pending transitions!`);
            return false;
        }
        this.protocolVersion = this.pendingTransitions.get(transitionId);
        this.pendingTransitions.delete(transitionId);
        return true;
    }

    prepareEpoch(data) {
        this._log(`Preparing epoch ${data.epoch} (v${data.protocol_version})`);
        if (data.epoch === 1) {
            this.protocolVersion = data.protocol_version;
            this.reinit();
        }
    }

    processProposals(optype, payload, connectedClients) {
        this._log(`Processing proposals for ${connectedClients.length} clients...`);
        const { commit, welcome } = this.session.processProposals(
            optype,
            payload,
            Array.from(connectedClients)
        );
        if (!commit) return null;
        return welcome ? Buffer.concat([commit, welcome]) : commit;
    }

    processCommit(payload) {
        const transitionId = payload.readUInt16BE(0);
        this._log(`Processing commit for transition ${transitionId}`);
        try {
            this.session.processCommit(payload.subarray(2));
            if (transitionId !== 0) {
                this.pendingTransitions.set(transitionId, this.protocolVersion);
            }
            return { transitionId, success: true };
        } catch (err) {
            this._log(`Error processing commit: ${err.message}`);
            this.recoverFromInvalidTransition(transitionId);
            return { transitionId, success: false };
        }
    }

    processWelcome(payload) {
        const transitionId = payload.readUInt16BE(0);
        this._log(`Processing welcome for transition ${transitionId}`);
        try {
            this.session.processWelcome(payload.subarray(2));
            if (transitionId !== 0) {
                this.pendingTransitions.set(transitionId, this.protocolVersion);
            }
            return { transitionId, success: true };
        } catch (err) {
            this._log(`Error processing welcome: ${err.message}`);
            this.recoverFromInvalidTransition(transitionId);
            return { transitionId, success: false };
        }
    }

    recoverFromInvalidTransition(transitionId) {
        this._log(`Recovering from invalid transition ${transitionId}`);
        this.emit('invalidateTransition', transitionId);
        this.reinit();
    }

    setExternalSender(payload) {
        this._log(`Setting external sender. Session Ready? ${this.ready}`);
        this.session.setExternalSender(payload);
        this._log(`Post-Sender: Ready=${this.ready} Code=${this.voicePrivacyCode}`);
    }

    encryptOpus(packet) {
        if (!this.session || !this.ready) return packet;
        return this.session.encryptOpus(packet);
    }

    getSerializedKeyPackage() {
        return this.session.getSerializedKeyPackage();
    }
}

module.exports = DaveSession;
