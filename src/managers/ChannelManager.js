const CachedManager = require('./CachedManager');
const TextChannel = require('../structures/TextChannel');
const Message = require('../structures/Message');

class ChannelManager extends CachedManager {
	constructor(client) {
		super(client, TextChannel);
	}

	add(data, cache = true) {
		return super.add(data, cache);
	}

	async fetch(channelId, options = {}) {
		const { force = false, cache = true } = options;

		if (!force) {
			const existing = this.get(channelId);
			if (existing) return existing;
		}

		const data = await this.client.rest.get(`/channels/${channelId}`);
		return this.add(data, cache);
	}

	async fetchGuildChannels(guildId, options = {}) {
		const { cache = true } = options;
		const data = await this.client.rest.get(`/guilds/${guildId}/channels`);
		if (!Array.isArray(data)) return [];

		if (!cache) {
			return data.map((channel) => new TextChannel(this.client, channel));
		}

		return data.map((channel) => this.add(channel, true));
	}

	async send(channelId, content, options = {}) {
		const body = typeof content === 'string' ? { content } : { ...content };

		if (typeof content === 'string' && options && Object.keys(options).length) {
			Object.assign(body, options);
		}

		const data = await this.client.rest.post(`/channels/${channelId}/messages`, { body });
		return data ? new Message(this.client, data) : null;
	}

	async edit(channelId, patch, options = {}) {
		const { reason } = options;
		const headers = reason
			? { 'X-Audit-Log-Reason': encodeURIComponent(reason) }
			: undefined;

		const data = await this.client.rest.patch(`/channels/${channelId}`, {
			headers,
			body: patch
		});

		return data ? this.add(data, true) : null;
	}

	async deleteChannel(channelId, options = {}) {
		const { reason } = options;
		const headers = reason
			? { 'X-Audit-Log-Reason': encodeURIComponent(reason) }
			: undefined;

		await this.client.rest.delete(`/channels/${channelId}`, { headers });
		return this.remove(channelId);
	}

	async createDM(userId) {
		const data = await this.client.rest.post('/users/@me/channels', {
			body: { recipient_id: userId }
		});

		return data ? this.add(data, true) : null;
	}
}

module.exports = ChannelManager;
