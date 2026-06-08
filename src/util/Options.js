const { Defaults } = require('./Constants');

function randomChoice(values) {
    return values[Math.floor(Math.random() * values.length)];
}

function randomBuildNumber() {
    const minBuild = 245000;
    const maxBuild = 250000;
    return Math.floor(Math.random() * (maxBuild - minBuild + 1)) + minBuild;
}

function randomBrowserVersion() {
    return randomChoice(['120.0.0.0', '119.0.0.0', '118.0.0.0']);
}

function defaultUserAgent(version) {
    return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version} Safari/537.36`;
}

class Options {
    static createDefault(provided = {}) {
        const browserVersion = provided.browser_version || randomBrowserVersion();
        const os = provided.os || randomChoice(['Windows', 'Mac', 'Linux']);

        const defaults = {
            os,
            browser: 'Chrome',
            device: 'PC',
            system_locale: 'en-US',
            browser_user_agent: defaultUserAgent(browserVersion),
            browser_version: browserVersion,
            os_version: '10',
            release_channel: 'stable',
            client_build_number: randomBuildNumber(),
            proxy: null,
            ws: {
                capabilities: Defaults.GatewayCapabilities
            },
            voice: {
                connectTimeout: 30000,
                debug: false,
                daveDebug: false,
                forceRawPayload: false
            },
            headers: {
                'Accept-Language': 'en-US,en;q=0.9',
                'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
                'Sec-Ch-Ua-Mobile': '?0',
                'Sec-Ch-Ua-Platform': '"Windows"',
                'Sec-Fetch-Dest': 'document',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Site': 'none',
                'Sec-Fetch-User': '?1',
                'Upgrade-Insecure-Requests': '1',
                Origin: 'https://discord.com',
                Referer: 'https://discord.com/channels/@me'
            }
        };

        const merged = {
            ...defaults,
            ...provided,
            ws: {
                ...defaults.ws,
                ...(provided.ws || {})
            },
            voice: {
                ...defaults.voice,
                ...(provided.voice || {})
            },
            headers: {
                ...defaults.headers,
                ...(provided.headers || {})
            }
        };

        return merged;
    }

    static validate(options) {
        if (!options || typeof options !== 'object') {
            throw new TypeError('Client options must be an object');
        }

        if (typeof options.browser !== 'string' || !options.browser) {
            throw new TypeError('options.browser must be a non-empty string');
        }

        if (typeof options.system_locale !== 'string' || !options.system_locale) {
            throw new TypeError('options.system_locale must be a non-empty string');
        }

        if (typeof options.client_build_number !== 'number' || Number.isNaN(options.client_build_number)) {
            throw new TypeError('options.client_build_number must be a number');
        }

        if (options.proxy !== null && typeof options.proxy !== 'string') {
            throw new TypeError('options.proxy must be null or a string');
        }

        if (!options.headers || typeof options.headers !== 'object') {
            throw new TypeError('options.headers must be an object');
        }

        if (!options.ws || typeof options.ws !== 'object') {
            throw new TypeError('options.ws must be an object');
        }

        if (!options.voice || typeof options.voice !== 'object') {
            throw new TypeError('options.voice must be an object');
        }

        if (
            typeof options.voice.connectTimeout !== 'number' ||
            Number.isNaN(options.voice.connectTimeout) ||
            options.voice.connectTimeout < 5000
        ) {
            throw new TypeError('options.voice.connectTimeout must be a number >= 5000');
        }

        if (typeof options.voice.debug !== 'boolean') {
            throw new TypeError('options.voice.debug must be a boolean');
        }

        if (typeof options.voice.daveDebug !== 'boolean') {
            throw new TypeError('options.voice.daveDebug must be a boolean');
        }

        if (typeof options.voice.forceRawPayload !== 'boolean') {
            throw new TypeError('options.voice.forceRawPayload must be a boolean');
        }
    }
}

module.exports = Options;