const Base = require('./Base');

class Channel extends Base {
    constructor(client, data) {
        super(client);
        this._patch(data);
    }

    _patch(data) {
        if (!data || typeof data !== 'object') return this;

        if (data.id !== undefined) this.id = data.id;
        if (data.type !== undefined) this.type = data.type;
        if (data.guild_id !== undefined) this.guildId = data.guild_id;

        return this;
    }

    toString() {
        return this.id ? `<#${this.id}>` : '[Channel]';
    }
}

module.exports = Channel;