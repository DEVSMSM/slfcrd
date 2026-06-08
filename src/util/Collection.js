class Collection extends Map {
    first(amount) {
        if (amount === undefined) {
            return this.values().next().value;
        }

        return Array.from(this.values()).slice(0, amount);
    }

    last(amount) {
        const values = Array.from(this.values());
        if (amount === undefined) {
            return values.length ? values[values.length - 1] : undefined;
        }

        return values.slice(-amount);
    }

    find(fn, thisArg) {
        for (const [key, value] of this) {
            if (fn.call(thisArg, value, key, this)) {
                return value;
            }
        }

        return undefined;
    }

    filter(fn, thisArg) {
        const results = new Collection();
        for (const [key, value] of this) {
            if (fn.call(thisArg, value, key, this)) {
                results.set(key, value);
            }
        }

        return results;
    }

    map(fn, thisArg) {
        const results = [];
        for (const [key, value] of this) {
            results.push(fn.call(thisArg, value, key, this));
        }

        return results;
    }

    some(fn, thisArg) {
        for (const [key, value] of this) {
            if (fn.call(thisArg, value, key, this)) {
                return true;
            }
        }

        return false;
    }

    every(fn, thisArg) {
        for (const [key, value] of this) {
            if (!fn.call(thisArg, value, key, this)) {
                return false;
            }
        }

        return true;
    }

    reduce(fn, initialValue) {
        let accumulator = initialValue;
        let initialized = initialValue !== undefined;

        for (const [key, value] of this) {
            if (!initialized) {
                accumulator = value;
                initialized = true;
                continue;
            }

            accumulator = fn(accumulator, value, key, this);
        }

        if (!initialized) {
            throw new TypeError('Reduce of empty collection with no initial value');
        }

        return accumulator;
    }

    sweep(fn, thisArg) {
        let count = 0;
        for (const [key, value] of this) {
            if (fn.call(thisArg, value, key, this)) {
                this.delete(key);
                count += 1;
            }
        }

        return count;
    }

    toJSON() {
        return Array.from(this.values());
    }
}

module.exports = Collection;