const Channel = require('./Channel');

class TextChannel extends Channel {
    constructor(client, data) {
        super(client, data);
    }

    _patch(data) {
        if (!data || typeof data !== 'object') return this;

        super._patch(data);

        this.id = data.id;
        this.name = data.name || this.name || null;
        this.lastMessageId = data.last_message_id || null;
        return this;
    }

    async send(content, options = {}) {
        const body = typeof content === 'string' ? { content } : { ...content };
        if (typeof content === 'string' && options && Object.keys(options).length) {
            Object.assign(body, options);
        }

        const data = await this.client.rest.post(`/channels/${this.id}/messages`, {
            body
        });

        if (!data) return null;

        const Message = require('./Message');
        return new Message(this.client, data);
    }

    toString() {
        return `<#${this.id}>`;
    }
}

module.exports = TextChannel;
