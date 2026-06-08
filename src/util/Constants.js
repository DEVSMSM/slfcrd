const GatewayOpcodes = {
    Dispatch: 0,
    Heartbeat: 1,
    Identify: 2,
    PresenceUpdate: 3,
    VoiceStateUpdate: 4,
    Resume: 6,
    Reconnect: 7,
    RequestGuildMembers: 8,
    InvalidSession: 9,
    Hello: 10,
    HeartbeatAck: 11
};

const GatewayEvents = {
    Ready: 'READY',
    MessageCreate: 'MESSAGE_CREATE',
    MessageUpdate: 'MESSAGE_UPDATE',
    MessageDelete: 'MESSAGE_DELETE',
    GuildCreate: 'GUILD_CREATE',
    GuildDelete: 'GUILD_DELETE',
    ChannelCreate: 'CHANNEL_CREATE',
    ChannelUpdate: 'CHANNEL_UPDATE',
    ChannelDelete: 'CHANNEL_DELETE',
    VoiceStateUpdate: 'VOICE_STATE_UPDATE',
    VoiceServerUpdate: 'VOICE_SERVER_UPDATE'
};

const ChannelTypes = {
    GuildText: 0,
    DM: 1,
    GuildVoice: 2,
    GroupDM: 3,
    GuildCategory: 4,
    GuildAnnouncement: 5,
    AnnouncementThread: 10,
    PublicThread: 11,
    PrivateThread: 12,
    GuildStageVoice: 13,
    GuildForum: 15
};

const MessageFlags = {
    Crossposted: 1 << 0,
    IsCrosspost: 1 << 1,
    SuppressEmbeds: 1 << 2,
    SourceMessageDeleted: 1 << 3,
    Urgent: 1 << 4,
    HasThread: 1 << 5,
    Ephemeral: 1 << 6,
    Loading: 1 << 7,
    FailedToMentionSomeRolesInThread: 1 << 8,
    SuppressNotifications: 1 << 12
};

const PresenceStatus = {
    Online: 'online',
    Idle: 'idle',
    Dnd: 'dnd',
    Invisible: 'invisible',
    Offline: 'offline'
};

const Defaults = {
    GatewayURL: 'wss://gateway.discord.gg/?v=10&encoding=json',
    GatewayCapabilities: 16381,
    APIBaseURL: 'https://discord.com/api/v10',
    ReconnectBaseDelay: 5000,
    ReconnectMaxDelay: 30000
};

module.exports = {
    GatewayOpcodes,
    GatewayEvents,
    ChannelTypes,
    MessageFlags,
    PresenceStatus,
    Defaults
};