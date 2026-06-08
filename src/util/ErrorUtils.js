/**
 * Formats an error into a readable string
 * @param {any} error 
 * @returns {string}
 */
function getErrorMessage(error) {
    if (!error) return 'Unknown error';
    
    if (typeof error === 'string') return error;

    if (error.name === 'DiscordAPIError') {
        const data = error.data || {};
        const code = error.code ? ` (Code: ${error.code})` : '';
        const detail = data.errors ? `\nDetails: ${JSON.stringify(data.errors, null, 2)}` : '';
        return `${error.message}${code}${detail}`;
    }

    if (error instanceof Error) {
        let msg = error.message || error.name || 'Unknown error';
        if (error.cause) {
            msg += ` | Cause: ${getErrorMessage(error.cause)}`;
        }
        return msg;
    }

    try {
        return JSON.stringify(error);
    } catch {
        return String(error);
    }
}

/**
 * Wraps an error with a new message and preserves the cause
 * @param {string} message 
 * @param {any} cause 
 * @returns {Error}
 */
function withCause(message, cause) {
    const error = new Error(message);
    if (cause) {
        error.cause = cause;
        // Optionally append cause message for environments that don't show .cause in stack traces
        error.message = `${message}: ${getErrorMessage(cause)}`;
    }
    return error;
}

module.exports = {
    getErrorMessage,
    withCause
};
