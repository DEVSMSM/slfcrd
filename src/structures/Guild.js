const Base = require('./Base');

class Guild extends Base {
    constructor(client, data) {
        super(client);
        this._patch(data);
    }

    _patch(data) {
        this.id = data.id;
        this.name = data.name;
        this.icon = data.icon;
        this.ownerId = data.owner_id;
        this.memberCount = data.member_count;
        return this;
    }

    toString() {
        return this.name;
    }
}

module.exports = Guild;
