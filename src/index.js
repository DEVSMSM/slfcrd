const BaseClient = require('./client/BaseClient');
const Client = require('./client/Client');
const Base = require('./structures/Base');
const Channel = require('./structures/Channel');
const Message = require('./structures/Message');
const Guild = require('./structures/Guild');
const TextChannel = require('./structures/TextChannel');
const { User, ClientUser } = require('./structures/User');
const RESTManager = require('./rest/RESTManager');
const WebSocketManager = require('./gateway/WebSocketManager');
const BaseManager = require('./managers/BaseManager');
const DataManager = require('./managers/DataManager');
const CachedManager = require('./managers/CachedManager');
const GuildManager = require('./managers/GuildManager');
const ChannelManager = require('./managers/ChannelManager');
const UserManager = require('./managers/UserManager');
const VoiceManager = require('./managers/VoiceManager');
const GuildVoiceBackend = require('./voice/GuildVoiceBackend');
const DmVoiceConnection = require('./voice/DmVoiceConnection');
const Collection = require('./util/Collection');
const Constants = require('./util/Constants');
const Options = require('./util/Options');
const CustomStatus = require('./structures/CustomStatus');
const RichPresence = require('./structures/RichPresence');

module.exports = {
    BaseClient,
    Client,
    Base,
    Channel,
    Message,
    Guild,
    TextChannel,
    User,
    ClientUser,
    RESTManager,
    WebSocketManager,
    BaseManager,
    DataManager,
    CachedManager,
    GuildManager,
    ChannelManager,
    UserManager,
    VoiceManager,
    GuildVoiceBackend,
    DmVoiceConnection,
    Collection,
    Constants,
    Options,
    CustomStatus,
    RichPresence
};
