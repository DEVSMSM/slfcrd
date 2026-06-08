const { EventEmitter } = require('events');
const { Defaults } = require('../util/Constants');
const DiscordAPIError = require('../util/DiscordAPIError');

class RESTManager extends EventEmitter {
  constructor(client) {
    super();
    this.client = client;
    this.baseURL = Defaults.APIBaseURL;
  }

  /**
   * Get enhanced headers for Discord API requests
   * @returns {object} Headers object
   */
  _getHeaders() {
    const options = this.client.options;
    const headers = {
      'Authorization': this.client.token,
      'Content-Type': 'application/json',
      'User-Agent': options.browser_user_agent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      ...options.headers
    };

    return headers;
  }

  async raw(method, endpoint, options = {}) {
    if (!this.client.token) throw new Error('NO_TOKEN_PROVIDED');

    // Merge custom headers with default headers
    const headers = {
      ...this._getHeaders(),
      ...(options.headers || {})
    };

    const fetchOptions = {
        method,
        headers
    };

    if (options.body) {
        fetchOptions.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    // Add proxy support if configured
    if (this.client.options.proxy) {
      fetchOptions.proxy = this.client.options.proxy;
    }

    const response = await fetch(`${this.baseURL}${endpoint}`, fetchOptions);

    let data;
    try {
        data = await response.json();
    } catch {
        data = null; 
    }

    // Check for captcha error and throw appropriate error
    if (response.status === 400 && data && data.captcha_key) {
      throw new Error(`Captcha required by Discord: ${data.captcha_key[0]}. Captcha solving functionality has been removed from selfcord.js.`);
    }

    if (!response.ok) {
        throw new DiscordAPIError(data || { message: response.statusText }, response.status, method, endpoint);
    }

    return data;
  }

  get(endpoint, options) {
    return this.raw('GET', endpoint, options);
  }

  post(endpoint, options) {
    return this.raw('POST', endpoint, options);
  }

  patch(endpoint, options) {
    return this.raw('PATCH', endpoint, options);
  }

  delete(endpoint, options) {
    return this.raw('DELETE', endpoint, options);
  }

  put(endpoint, options) {
    return this.raw('PUT', endpoint, options);
  }
}

module.exports = RESTManager;