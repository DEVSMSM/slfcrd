const CachedManager = require('./CachedManager');
const { User } = require('../structures/User');

class UserManager extends CachedManager {
    constructor(client) {
        super(client, User);
    }

    add(data, cache = true) {
        return super.add(data, cache);
    }

    async fetch(userId, options = {}) {
        const { force = false, cache = true } = options;

        if (!force) {
            const existing = this.get(userId);
            if (existing) return existing;
        }

        const data = await this.client.rest.get(`/users/${userId}`);
        return this.add(data, cache);
    }

    async fetchMe(options = {}) {
        const { force = false, cache = true } = options;

        if (!force && this.client.user) {
            return this.client.user;
        }

        const data = await this.client.rest.get('/users/@me');
        if (!data) return null;

        const user = this.add(data, cache);
        this.client.user = user;
        return user;
    }

    async createDM(userId) {
        return this.client.channels.createDM(userId);
    }
}

module.exports = UserManager;