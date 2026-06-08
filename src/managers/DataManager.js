const BaseManager = require('./BaseManager');

class DataManager extends BaseManager {
    constructor(client, holds) {
        super(client);
        Object.defineProperty(this, 'holds', { value: holds });
    }

    resolve(data) {
        if (!data) return null;

        if (this.holds && data instanceof this.holds) {
            return data;
        }

        const id = this.resolveId(data);
        if (!id) return null;

        if (!this.cache || typeof this.cache.get !== 'function') {
            return null;
        }

        return this.cache.get(id) || null;
    }

    resolveId(data) {
        if (data === null || data === undefined) return null;

        if (typeof data === 'string' || typeof data === 'number' || typeof data === 'bigint') {
            return String(data);
        }

        if (this.holds && data instanceof this.holds && data.id !== undefined) {
            return String(data.id);
        }

        if (typeof data === 'object' && data.id !== undefined) {
            return String(data.id);
        }

        return null;
    }
}

module.exports = DataManager;