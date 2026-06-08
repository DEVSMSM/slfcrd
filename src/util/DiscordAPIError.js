/**
 * Represents an error from the Discord API.
 * @extends Error
 */
class DiscordAPIError extends Error {
    constructor(data, status, method, endpoint) {
        super(data.message || 'Discord API Error');
        this.name = 'DiscordAPIError';
        
        /**
         * The HTTP status code of the response
         * @type {number}
         */
        this.status = status;
        
        /**
         * The HTTP method used for the request
         * @type {string}
         */
        this.method = method;
        
        /**
         * The endpoint of the request
         * @type {string}
         */
        this.endpoint = endpoint;
        
        /**
         * The error code from Discord
         * @type {number}
         */
        this.code = data.code;
        
        /**
         * The full response data
         * @type {Object}
         */
        this.data = data;
        
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, DiscordAPIError);
        }
    }
}

module.exports = DiscordAPIError;
