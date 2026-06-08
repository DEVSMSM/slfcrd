class Base {
    constructor(client) {
        Object.defineProperty(this, 'client', { value: client });
    }

    _patch(data) {
        return data;
    }

    _clone() {
        return Object.assign(Object.create(this), this);
    }

    _update(data) {
        const clone = this._clone();
        this._patch(data);
        return clone;
    }

    toJSON() {
        const out = {};
        for (const key of Object.keys(this)) {
            out[key] = this[key];
        }
        return out;
    }

    valueOf() {
        return this.id;
    }
}

module.exports = Base;