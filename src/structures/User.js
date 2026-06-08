const Base = require('./Base');
const { GatewayOpcodes } = require('../util/Constants');

class User extends Base {
    constructor(client, data) {
        super(client);
        this._patch(data);
    }

    _patch(data) {
        this.id = data.id;
        this.username = data.username;
        this.discriminator = data.discriminator;
        this.avatar = data.avatar;
        this.bot = !!data.bot;
        this.system = !!data.system;
        return this;
    }

    get tag() {
        return this.discriminator === '0' || !this.discriminator 
            ? this.username 
            : `${this.username}#${this.discriminator}`;
    }

    toString() {
        return `<@${this.id}>`;
    }
}

class ClientUser extends User {
    constructor(client, data) {
        super(client, data);
        this._patchClient(data);
    }

    _patch(data) {
        super._patch(data);
        this._patchClient(data);
        return this;
    }

    _patchClient(data) {
        this.mfaEnabled = data.mfa_enabled;
        this.email = data.email;
        this.phone = data.phone;
    }

    /**
     * Sets the presence of the selfbot
     * @param {Object} presence The presence object (e.g. { status: 'dnd', afk: false, activities: [...] })
     */
    setPresence(presence) {
        let activities = [];
        
        if (presence.activities) {
            activities = presence.activities.map(a => typeof a.toJSON === 'function' ? a.toJSON() : a).filter(Boolean);
        }

        this.client.ws.send({
            op: GatewayOpcodes.PresenceUpdate,
            d: {
                since: presence.since || null,
                activities: activities,
                status: presence.status || 'online',
                afk: presence.afk || false
            }
        });
    }

    /**
     * Sets just the online status
     * @param {string} status 'online' | 'dnd' | 'idle' | 'invisible'
     */
    setStatus(status) {
        this.setPresence({ status });
    }

    setActivity(activity) {
        this.setPresence({
            activities: [activity]
        });
    }
}

module.exports = { User, ClientUser };
