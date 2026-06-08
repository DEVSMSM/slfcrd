const Base = require('./Base');
const { User } = require('./User');

class Message extends Base {
    constructor(client, data) {
        super(client);
        this._patch(data);
    }

    _patch(data) {
        if (!data || typeof data !== 'object') return this;

        if (data.id) this.id = data.id;
        if (data.channel_id !== undefined) this.channelId = data.channel_id;
        if (data.guild_id !== undefined) this.guildId = data.guild_id;
        if (data.content !== undefined) this.content = data.content;

        if (data.author && data.author.id) {
            if (this.client.users && typeof this.client.users.add === 'function') {
                this.author = this.client.users.add(data.author, true);
            } else {
                this.author = new User(this.client, data.author);
            }
        }

        this.applicationId = data.application_id || this.applicationId || (this.author ? this.author.id : null);
        this.timestamp = data.timestamp ? new Date(data.timestamp) : this.timestamp || null;
        this.components = data.components || this.components || [];
        this.embeds = data.embeds || this.embeds || [];
        this.attachments = data.attachments || this.attachments || [];
        this.mentions = data.mentions || this.mentions || [];
        this.reactions = data.reactions || this.reactions || [];
        this.pinned = data.pinned ?? this.pinned ?? false;
        this.type = data.type ?? this.type ?? 0;
        this.flags = data.flags ?? this.flags ?? 0;
        return this;
    }

    get channel() {
        if (!this.channelId || !this.client.channels) return null;

        const cached = this.client.channels.cache.get(this.channelId);
        if (cached) return cached;

        return this.client.channels.add({
            id: this.channelId,
            guild_id: this.guildId,
            type: 0
        }, true);
    }

    get guild() {
        if (!this.guildId || !this.client.guilds) return null;
        return this.client.guilds.get(this.guildId) || null;
    }

    async reply(content, options = {}) {
        const body = typeof content === 'string' ? { content } : { ...content };
        body.message_reference = { message_id: this.id };
        
        if (typeof content === 'string' && options.embeds) {
            body.embeds = options.embeds;
        }
        
        if (typeof content === 'string' && options.attachments) {
            body.attachments = options.attachments;
        }
        
        if (typeof content === 'string' && options.components) {
            body.components = options.components;
        }
        
        const data = await this.client.rest.post(`/channels/${this.channelId}/messages`, {
            body
        });

        return data ? new Message(this.client, data) : null;
    }

    async delete() {
        return this.client.rest.delete(`/channels/${this.channelId}/messages/${this.id}`);
    }

    async edit(content, options = {}) {
        const body = typeof content === 'string' ? { content } : { ...content };
        
        if (typeof content === 'string' && options.embeds) {
            body.embeds = options.embeds;
        }
        
        if (typeof content === 'string' && options.components) {
            body.components = options.components;
        }
        
        if (typeof content === 'string' && options.flags !== undefined) {
            body.flags = options.flags;
        }
        
        const data = await this.client.rest.patch(`/channels/${this.channelId}/messages/${this.id}`, {
            body
        });

        return data ? new Message(this.client, data) : null;
    }

    async clickButton(customId) {
        if (!this.client.ws.sessionID) throw new Error('Cannot click button without active session.');
        
        return this.client.rest.post('/interactions', {
            body: {
                type: 3, // MESSAGE_COMPONENT
                guild_id: this.guildId,
                channel_id: this.channelId,
                message_flags: 0,
                message_id: this.id,
                application_id: this.applicationId,
                session_id: this.client.ws.sessionID,
                data: {
                    component_type: 2, // BUTTON
                    custom_id: customId
                }
            }
        });
    }

    async selectMenu(customId, values = []) {
        if (!this.client.ws.sessionID) throw new Error('Cannot select menu without active session.');
        
        return this.client.rest.post('/interactions', {
            body: {
                type: 3, // MESSAGE_COMPONENT
                guild_id: this.guildId,
                channel_id: this.channelId,
                message_flags: 0,
                message_id: this.id,
                application_id: this.applicationId,
                session_id: this.client.ws.sessionID,
                data: {
                    component_type: 3, // STRING_SELECT
                    custom_id: customId,
                    values: Array.isArray(values) ? values : [values]
                }
            }
        });
    }

    /**
     * Add a reaction to this message
     * @param {string} emoji - Emoji to react with (format: "👍" or "🅱️" or "name:id" for custom emojis)
     * @returns {Promise<void>}
     */
    async react(emoji) {
        // URL encode the emoji
        const encodedEmoji = encodeURIComponent(emoji);
        return this.client.rest.put(`/channels/${this.channelId}/messages/${this.id}/reactions/${encodedEmoji}/@me`);
    }

    /**
     * Remove a reaction from this message
     * @param {string} emoji - Emoji to remove
     * @param {string} userId - User ID whose reaction to remove (defaults to current user)
     * @returns {Promise<void>}
     */
    async removeReaction(emoji, userId = '@me') {
        const encodedEmoji = encodeURIComponent(emoji);
        return this.client.rest.delete(`/channels/${this.channelId}/messages/${this.id}/reactions/${encodedEmoji}/${userId}`);
    }

    /**
     * Get reactions for this message
     * @param {string} emoji - Emoji to get reactions for
     * @returns {Promise<Array>} Array of users who reacted
     */
    async getReactions(emoji) {
        const encodedEmoji = encodeURIComponent(emoji);
        return this.client.rest.get(`/channels/${this.channelId}/messages/${this.id}/reactions/${encodedEmoji}`);
    }

    /**
     * Clear all reactions from this message
     * @returns {Promise<void>}
     */
    async clearReactions() {
        return this.client.rest.delete(`/channels/${this.channelId}/messages/${this.id}/reactions`);
    }

    /**
     * Pin this message
     * @returns {Promise<void>}
     */
    async pin() {
        await this.client.rest.put(`/channels/${this.channelId}/pins/${this.id}`);
        this.pinned = true;
    }

    /**
     * Unpin this message
     * @returns {Promise<void>}
     */
    async unpin() {
        await this.client.rest.delete(`/channels/${this.channelId}/pins/${this.id}`);
        this.pinned = false;
    }

    /**
     * Crosspost (publish) this message to announcement channels
     * @returns {Promise<Message>}
     */
    async crosspost() {
        const data = await this.client.rest.post(`/channels/${this.channelId}/messages/${this.id}/crosspost`);
        return data ? new Message(this.client, data) : null;
    }

    /**
     * Start a thread from this message
     * @param {Object} options - Thread options
     * @param {string} options.name - Thread name
     * @param {number} options.autoArchiveDuration - Auto-archive duration in minutes
     * @param {number} options.rateLimitPerUser - Rate limit per user in seconds
     * @returns {Promise<Object>} Thread channel data
     */
    async startThread(options) {
        const body = {
            name: options.name,
            auto_archive_duration: options.autoArchiveDuration || 1440,
            rate_limit_per_user: options.rateLimitPerUser || 0,
            message_id: this.id
        };
        
        return this.client.rest.post(`/channels/${this.channelId}/messages/${this.id}/threads`, {
            body
        });
    }

    /**
     * Fetch this message with updated data
     * @returns {Promise<Message>}
     */
    async fetch() {
        const data = await this.client.rest.get(`/channels/${this.channelId}/messages/${this.id}`);
        this._patch(data);
        return this;
    }

    /**
     * Bulk delete messages (including this one)
     * @param {string} channelId - Channel ID
     * @param {Array<string>} messageIds - Array of message IDs to delete
     * @param {Object} client - Client instance
     * @returns {Promise<void>}
     */
    static async bulkDelete(channelId, messageIds, client) {
        if (messageIds.length < 2 || messageIds.length > 100) {
            throw new Error('Bulk delete requires between 2 and 100 messages');
        }
        
        if (!client) {
            throw new Error('Client instance is required for bulkDelete');
        }
        
        return client.rest.post(`/channels/${channelId}/messages/bulk-delete`, {
            body: { messages: messageIds }
        });
    }
}

module.exports = Message;
