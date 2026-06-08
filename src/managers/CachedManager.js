const DataManager = require('./DataManager');
const Collection = require('../util/Collection');

class CachedManager extends DataManager {
    constructor(client, holds, iterable) {
        super(client, holds);
        this.cache = new Collection(iterable);
    }

    add(data, cache = true) {
        return this._add(data, cache);
    }

    remove(id) {
        return this._remove(id);
    }

    get(id) {
        const resolved = this.resolveId(id);
        if (!resolved) return undefined;
        return this.cache.get(resolved);
    }

    has(id) {
        const resolved = this.resolveId(id);
        if (!resolved) return false;
        return this.cache.has(resolved);
    }

    set(id, value) {
        const resolved = this.resolveId(id);
        if (!resolved) {
            throw new TypeError('Cannot set cache value without a resolvable id');
        }

        return this.cache.set(resolved, value);
    }

    delete(id) {
        const resolved = this.resolveId(id);
        if (!resolved) return false;
        return this.cache.delete(resolved);
    }

    clear() {
        this.cache.clear();
        return this;
    }

    _add(data, cache = true) {
        if (!data) return null;

        const id = this.resolveId(data);
        if (!id) return null;

        const existing = this.cache.get(id);
        if (existing) {
            if (typeof existing._patch === 'function' && existing !== data) {
                existing._patch(data);
            }
            return existing;
        }

        const entry = this.holds && data instanceof this.holds
            ? data
            : new this.holds(this.client, data);

        if (cache) {
            this.cache.set(id, entry);
        }

        return entry;
    }

    _remove(id) {
        const resolved = this.resolveId(id);
        if (!resolved) return null;

        const cached = this.cache.get(resolved) || null;
        this.cache.delete(resolved);
        return cached;
    }
}

module.exports = CachedManager;