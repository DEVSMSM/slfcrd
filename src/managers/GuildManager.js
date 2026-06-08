const Guild = require('../structures/Guild');
const CachedManager = require('./CachedManager');
const { getErrorMessage, withCause } = require('../util/ErrorUtils');

class GuildManager extends CachedManager {
    constructor(client) {
        super(client, Guild);
    }

    /**
     * Joins a guild using an invite code with enhanced headers
     * @param {string} inviteCode 
     * @param {Object} options - Additional options
     * @param {boolean} options.bypassScreening - Attempt to bypass screening/onboarding
     * @param {boolean} options.bypassVerification - Attempt to bypass verification
     * @returns {Promise<Guild>}
     */
    async join(inviteCode, options = {}) {
        const { bypassScreening = false, bypassVerification = false } = options;
        
        // Enhanced headers for guild join requests to avoid detection
        const guildHeaders = {
            'X-Context-Properties': Buffer.from(JSON.stringify({
                location: 'Join Guild',
                locationGuildId: null,
                locationChannelId: null,
                locationChannelType: 0
            })).toString('base64'),
            'X-Discord-Locale': this.client.options.system_locale || 'en-US',
            'X-Tracking-Pixel': 'true',
            'X-Super-Properties': Buffer.from(JSON.stringify({
                os: this.client.options.os || 'Windows',
                browser: this.client.options.browser || 'Discord Client',
                device: this.client.options.device || '',
                browser_user_agent: this.client.options.browser_user_agent || '',
                browser_version: this.client.options.browser_version || '',
                os_version: this.client.options.os_version || '',
                release_channel: this.client.options.release_channel || 'stable',
                client_build_number: this.client.options.client_build_number || 9999,
                client_event_source: null
            })).toString('base64')
        };

        try {
            // Attempt to join the guild
            const data = await this.client.rest.post(`/invites/${inviteCode}`, {
                headers: guildHeaders,
                body: {}
            });

            if (data && data.guild) {
                const guild = this.add(data.guild, true);
                
                // If bypass screening is requested, attempt to complete onboarding
                if (bypassScreening) {
                    await this._bypassOnboarding(guild.id);
                }
                
                // If bypass verification is requested, attempt to skip verification
                if (bypassVerification) {
                    await this._bypassVerification(guild.id);
                }
                
                return guild;
            }

            return null;
        } catch (error) {
            // Provide detailed error context
            const errorStr = getErrorMessage(error);
            
            if (errorStr.includes('captcha')) {
                this.client.emit('guildJoinFailed', {
                    inviteCode,
                    reason: 'captcha_required',
                    error: errorStr
                });
                
                throw withCause('Failed to join guild - Captcha required. Captcha solving functionality has been removed from selfcord.js', error);
            }
            
            this.client.emit('guildJoinFailed', {
                inviteCode,
                reason: 'unknown',
                error: errorStr
            });
            
            throw error;
        }
    }

    /**
     * Attempt to bypass guild onboarding/screening
     * @param {string} guildId 
     * @returns {Promise<void>}
     * @private
     */
    async _bypassOnboarding(guildId) {
        try {
            // First, check if guild has onboarding
            const guildData = await this.client.rest.get(`/guilds/${guildId}`);
            
            if (guildData && guildData.features && guildData.features.includes('ONBOARDING')) {
                this.client.emit('debug', `[GuildManager] Guild ${guildId} has onboarding, attempting to bypass...`);
                
                // Get onboarding data
                const onboardingData = await this.client.rest.get(`/guilds/${guildId}/onboarding`);
                
                if (onboardingData && onboardingData.prompts) {
                    // Create responses for all prompts (accept default or first option)
                    const responses = onboardingData.prompts.map(prompt => ({
                        prompt_id: prompt.id,
                        option_ids: prompt.options.length > 0 ? [prompt.options[0].id] : []
                    }));
                    
                    // Submit onboarding responses
                    await this.client.rest.put(`/guilds/${guildId}/onboarding-responses`, {
                        body: {
                            responses,
                            onboarding_completed: true
                        }
                    });
                    
                    this.client.emit('debug', `[GuildManager] Onboarding bypassed for guild ${guildId}`);
                    this.client.emit('onboardingBypassed', { guildId });
                }
            }
        } catch (error) {
            this.client.emit('debug', `[GuildManager] Failed to bypass onboarding for guild ${guildId}: ${error.message}`);
            // Don't throw - this is just an attempt to bypass
        }
    }

    /**
     * Attempt to bypass verification
     * @param {string} guildId 
     * @returns {Promise<void>}
     * @private
     */
    async _bypassVerification(guildId) {
        try {
            // Get guild verification level
            const guildData = await this.client.rest.get(`/guilds/${guildId}`);
            
            if (guildData && guildData.verification_level > 0) {
                this.client.emit('debug', `[GuildManager] Guild ${guildId} has verification level ${guildData.verification_level}, attempting to bypass...`);
                
                // Try to accept verification if required
                // Note: This may not work for all verification levels
                await this.client.rest.post(`/guilds/${guildId}/requests/@me`, {
                    body: {
                        verification_fields: {}
                    }
                });
                
                this.client.emit('debug', `[GuildManager] Verification bypass attempted for guild ${guildId}`);
                this.client.emit('verificationBypassed', { guildId });
            }
        } catch (error) {
            this.client.emit('debug', `[GuildManager] Failed to bypass verification for guild ${guildId}: ${error.message}`);
            // Don't throw - this is just an attempt to bypass
        }
    }

    /**
     * Leaves a guild by ID
     * @param {string} guildId 
     * @returns {Promise<void>}
     */
    async leave(guildId) {
        await this.client.rest.delete(`/users/@me/guilds/${guildId}`);
        this.remove(guildId);
    }

    /**
     * Get guild information
     * @param {string} guildId 
     * @returns {Promise<Guild>}
     */
    async fetch(guildId) {
        const existing = this.get(guildId);
        if (existing) return existing;

        const data = await this.client.rest.get(`/guilds/${guildId}`);
        if (data) {
            return this.add(data, true);
        }
        return null;
    }

    /**
     * Get guild preview (public information without joining)
     * @param {string} guildId 
     * @returns {Promise<Object>}
     */
    async getPreview(guildId) {
        return this.client.rest.get(`/guilds/${guildId}/preview`);
    }

    /**
     * Create an invite for a guild channel
     * @param {string} channelId 
     * @param {Object} options - Invite options
     * @param {number} options.maxAge - Max age in seconds (0 for never)
     * @param {number} options.maxUses - Max uses (0 for unlimited)
     * @param {boolean} options.temporary - Temporary membership
     * @param {boolean} options.unique - Unique invite
     * @returns {Promise<Object>} Invite data
     */
    async createInvite(channelId, options = {}) {
        const body = {
            max_age: options.maxAge || 86400,
            max_uses: options.maxUses || 0,
            temporary: options.temporary || false,
            unique: options.unique || false
        };
        
        return this.client.rest.post(`/channels/${channelId}/invites`, {
            body
        });
    }

    /**
     * Get guild invites
     * @param {string} guildId 
     * @returns {Promise<Array>}
     */
    async getInvites(guildId) {
        return this.client.rest.get(`/guilds/${guildId}/invites`);
    }

    /**
     * Get guild channels
     * @param {string} guildId 
     * @returns {Promise<Array>}
     */
    async getChannels(guildId) {
        return this.client.rest.get(`/guilds/${guildId}/channels`);
    }

    /**
     * Get guild members
     * @param {string} guildId 
     * @param {Object} options - Member fetching options
     * @param {number} options.limit - Max members to fetch (1-1000)
     * @param {string} options.after - Get members after this user ID
     * @returns {Promise<Array>}
     */
    async getMembers(guildId, options = {}) {
        const query = new URLSearchParams();
        if (options.limit) query.set('limit', options.limit);
        if (options.after) query.set('after', options.after);
        
        return this.client.rest.get(`/guilds/${guildId}/members?${query.toString()}`);
    }

    /**
     * Get guild bans
     * @param {string} guildId 
     * @returns {Promise<Array>}
     */
    async getBans(guildId) {
        return this.client.rest.get(`/guilds/${guildId}/bans`);
    }

    /**
     * Get guild roles
     * @param {string} guildId 
     * @returns {Promise<Array>}
     */
    async getRoles(guildId) {
        return this.client.rest.get(`/guilds/${guildId}/roles`);
    }

    /**
     * Search for guilds by name or other criteria
     * @param {string} query - Search query
     * @param {Object} options - Search options
     * @param {number} options.limit - Max results (1-100)
     * @returns {Promise<Array>}
     */
    async search(query, options = {}) {
        // Note: This endpoint may be rate limited or require special permissions
        const body = {
            query,
            limit: options.limit || 25
        };
        
        return this.client.rest.post(`/guilds/search`, {
            body
        });
    }
}

module.exports = GuildManager;
