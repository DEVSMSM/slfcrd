const Base = require('./Base');

class CustomStatus extends Base {
    constructor(client = null) {
        super(client);
        this.type = 4; // Custom Status type
        this.name = 'Custom Status';
        this.state = null;
        this.emoji = null;
    }

    setState(state) {
        this.state = state;
        return this;
    }

    setEmoji(emojiName, emojiId = null, animated = false) {
        this.emoji = {
            name: emojiName,
            id: emojiId,
            animated
        };
        return this;
    }

    toJSON() {
        if (!this.state && !this.emoji) return null;
        
        const payload = {
            type: this.type,
            name: this.name,
        };

        if (this.state) payload.state = this.state;
        if (this.emoji) payload.emoji = this.emoji;

        return payload;
    }
}

module.exports = CustomStatus;
