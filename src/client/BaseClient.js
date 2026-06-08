const { EventEmitter } = require('events');
const RESTManager = require('../rest/RESTManager');
const Options = require('../util/Options');

class BaseClient extends EventEmitter {
    constructor(options = {}) {
        super();

        this.token = null;
        this.options = Options.createDefault(options);
        Options.validate(this.options);

        this.rest = new RESTManager(this);
    }

    destroy() {
        if (this.ws && typeof this.ws.disconnect === 'function') {
            this.ws.disconnect();
        }
    }
}

module.exports = BaseClient;