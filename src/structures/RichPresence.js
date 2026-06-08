const Base = require('./Base');

class RichPresence extends Base {
    constructor(client = null) {
        super(client);
        this.name = null;
        this.type = 0; // Default to Playing
        this.url = null;
        this.details = null;
        this.state = null;
        this.application_id = null;
        this.timestamps = null;
        this.assets = null;
    }

    setName(name) {
        this.name = name;
        return this;
    }

    /**
     * Set the activity type
     * 0: Playing
     * 1: Streaming
     * 2: Listening
     * 3: Watching
     * 5: Competing
     */
    setType(type) {
        this.type = type;
        return this;
    }

    setURL(url) {
        this.url = url;
        return this;
    }

    setDetails(details) {
        this.details = details;
        return this;
    }

    setState(state) {
        this.state = state;
        return this;
    }

    setApplicationId(id) {
        this.application_id = id;
        return this;
    }

    setStartTimestamp(timestamp) {
        if (!this.timestamps) this.timestamps = {};
        this.timestamps.start = timestamp;
        return this;
    }

    setEndTimestamp(timestamp) {
        if (!this.timestamps) this.timestamps = {};
        this.timestamps.end = timestamp;
        return this;
    }

    setAssets(largeImage, largeText, smallImage, smallText) {
        if (!this.assets) this.assets = {};
        if (largeImage) this.assets.large_image = largeImage;
        if (largeText) this.assets.large_text = largeText;
        if (smallImage) this.assets.small_image = smallImage;
        if (smallText) this.assets.small_text = smallText;
        return this;
    }

    toJSON() {
        if (!this.name) throw new Error('RichPresence requires a name.');
        
        const payload = {
            name: this.name,
            type: this.type,
        };

        if (this.url) payload.url = this.url;
        if (this.details) payload.details = this.details;
        if (this.state) payload.state = this.state;
        if (this.application_id) payload.application_id = this.application_id;
        if (this.timestamps) payload.timestamps = this.timestamps;
        if (this.assets) payload.assets = this.assets;

        return payload;
    }
}

module.exports = RichPresence;
