# Client

The main entry point for the slfcrd library. Represents a Discord selfbot client.

`Client` now extends `BaseClient` and uses manager-based caches for users/channels/guilds.

## Constructor

```javascript
const { Client } = require('slfcrd');
const client = new Client(options);
```

### Options

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `os` | `string` | Random | Operating system fingerprint (`'Windows'`, `'Mac'`, `'Linux'`) |
| `browser` | `string` | `'Chrome'` | Browser fingerprint |
| `device` | `string` | `'PC'` | Device type |
| `system_locale` | `string` | `'en-US'` | System locale |
| `browser_user_agent` | `string` | Generated | User agent string |
| `browser_version` | `string` | Generated | Browser version |
| `os_version` | `string` | `'10'` | OS version |
| `release_channel` | `string` | `'stable'` | Discord release channel |
| `client_build_number` | `number` | Generated | Discord client build number |
| `voice` | `object` | See below | Voice connection configuration |
| `headers` | `object` | {} | Additional HTTP headers |
| `proxy` | `string` | `null` | Proxy URL (optional) |

### Voice Options

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `connectTimeout` | `number` | `30000` | Timeout in ms for voice connection setup |
| `debug` | `boolean` | `false` | Enable detailed @discordjs/voice debug logs |
| `daveDebug` | `boolean` | `false` | Enable detailed DAVE E2EE debug logs |
| `forceRawPayload` | `boolean` | `false` | Force raw voice payload (bypass E2EE wait) |

## Properties

### `client.token`
The Discord user token.

### `client.user`
The logged-in user (ClientUser instance).

### `client.guilds`
GuildManager instance for guild operations.

### `client.channels`
ChannelManager instance for global channel cache/fetch/send operations.

### `client.users`
UserManager instance with `cache` and `fetch()` methods.

### `client.voice`
VoiceManager instance for voice operations.

### `client.rest`
RESTManager instance for API requests.

### `client.ws`
WebSocketManager instance for gateway connection.

## Methods

### `client.login(token)`
Logs in to Discord with a user token.

```javascript
client.login('YOUR_USER_TOKEN');
```

### Event Handling

The Client extends EventEmitter and emits the following events:

- `ready` - When client is ready
- `messageCreate` - When a message is created
- `messageUpdate` - When a message is updated
- `messageDelete` - When a message is deleted
- `guildCreate` - When joining a guild
- `guildDelete` - When leaving a guild
- `voiceStateUpdate` - Voice state changes
- `voiceServerUpdate` - Voice server updates
- `debug` - Debug information
- `error` - Error events

## Example

```javascript
const { Client } = require('slfcrd');

const client = new Client({
    os: 'Windows',
    browser: 'Discord Client',
    release_channel: 'ptb'
});

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

client.on('messageCreate', async (message) => {
    if (message.content === '!ping') {
        await message.reply('Pong!');
    }
});

client.login('YOUR_USER_TOKEN');