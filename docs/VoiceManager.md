# VoiceManager

Manages voice connections for both **guild voice channels** (via `@discordjs/voice`) and **DM voice calls** (via custom DM voice stack).

## Architecture

```
VoiceManager
├── Guild Voice (via @discordjs/voice)
│   └── GuildVoiceBackend  ← single backend, no fallback
└── DM Voice (custom DM stack)
    └── DmVoiceConnection, DmAudioPlayer, DmVoiceWebSocket, etc.
```

### Guild Voice

Guild voice connections use [`@discordjs/voice`](https://www.npmjs.com/package/@discordjs/voice) exclusively via the [`GuildVoiceBackend`](../src/voice/GuildVoiceBackend.js) class. This provides reliable, well-tested voice functionality including:

- `joinVoiceChannel()` for connection setup
- `entersState()` for readiness tracking
- `createAudioPlayer()` / `createAudioResource()` for playback
- Built-in reconnection, move handling, and state management

### DM Voice

DM voice calls use a custom implementation since `@discordjs/voice` requires a `guildId` parameter. The DM voice stack handles WebSocket signaling, UDP encryption, DAVE E2EE, and audio playback directly.

---

## Constructor

```javascript
// Accessed through client.voice
const voiceManager = client.voice;
```

## Properties

| Property | Type | Description |
|----------|------|-------------|
| `connections` | `Collection<Snowflake, GuildVoiceBackend>` | Active guild voice connections (keyed by guild ID) |
| `dmConnections` | `Collection<Snowflake, DmVoiceConnection>` | Active DM voice connections (keyed by channel ID) |
| `cache` | `Collection<Snowflake, GuildVoiceBackend>` | Alias for `connections` |

---

## Guild Voice Methods

### `voiceManager.joinChannel(guildId, channelId)`

Joins a voice channel in a guild using `@discordjs/voice`.

```javascript
try {
    const connection = await client.voice.joinChannel('GUILD_ID', 'CHANNEL_ID');
    console.log('Connected!');
} catch (err) {
    console.error(`Failed to join: ${err.message}`);
}
```

**Returns:** `Promise<GuildVoiceBackend>`

**Errors:**
- Invalid guild/channel ID
- Channel not found
- Channel not a voice/stage channel
- Connection timeout (configurable via `options.voice.connectTimeout`)

### `voiceManager.leaveChannel(guildId)`

Leaves a voice channel and cleans up all resources.

```javascript
client.voice.leaveChannel('GUILD_ID');
```

---

## DM Voice Methods

### `voiceManager.joinDmChannel(channelId)`

Joins a DM voice call.

```javascript
const connection = await client.voice.joinDmChannel('DM_CHANNEL_ID');
```

**Returns:** `Promise<DmVoiceConnection>`

### `voiceManager.leaveDmChannel(channelId)`

Leaves a DM voice call.

```javascript
client.voice.leaveDmChannel('DM_CHANNEL_ID');
```

### `voiceManager.playDmAudio(channelId, fileOrStream, options)`

Plays audio in a DM voice call.

```javascript
await client.voice.playDmAudio('DM_CHANNEL_ID', '/path/to/audio.mp3', {
    volume: 100
});
```

### `voiceManager.streamInDm(channelId, streamType)`

Starts streaming in a DM voice call.

```javascript
// Stream types: 'screen' or 'video'
await client.voice.streamInDm('DM_CHANNEL_ID', 'screen');
```

### `voiceManager.stopStreamInDm(channelId)`

Stops streaming in a DM voice call.

```javascript
await client.voice.stopStreamInDm('DM_CHANNEL_ID');
```

### `voiceManager.setDmVolume(channelId, volumePercent)`

Sets volume for DM audio playback.

```javascript
client.voice.setDmVolume('DM_CHANNEL_ID', 75); // 75% volume
```

---

## GuildVoiceBackend

The [`GuildVoiceBackend`](../src/voice/GuildVoiceBackend.js) is the class returned when joining a guild voice channel. It wraps `@discordjs/voice` and provides a clean API.

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `guildId` | `Snowflake` | Guild ID |
| `channelId` | `Snowflake` | Current channel ID |
| `isDm` | `false` | Always `false` for guild connections |
| `isPlaying` | `boolean` | Whether audio is currently playing |
| `isPaused` | `boolean` | Whether playback is paused |

### Methods

#### `backend.play(fileOrStream, options)`

Starts playing audio.

```javascript
connection.play('/path/to/audio.mp3', { volume: 100 });
```

#### `backend.stop()`

Stops playback.

```javascript
connection.stop();
```

#### `backend.pause()`

Pauses playback. Returns `true` if paused successfully.

```javascript
if (connection.pause()) {
    console.log('Paused');
}
```

#### `backend.resume()`

Resumes playback. Returns `true` if resumed successfully.

```javascript
if (connection.resume()) {
    console.log('Resumed');
}
```

#### `backend.queue(fileOrStream, options)`

Adds audio to the playback queue.

```javascript
connection.queue('song1.mp3', { volume: 100 });
connection.queue('song2.mp3', { volume: 80 });
```

#### `backend.skip()`

Skips to the next item in queue.

```javascript
connection.skip();
```

#### `backend.clearQueue()`

Clears the playback queue.

```javascript
connection.clearQueue();
```

#### `backend.getQueueInfo()`

Gets queue information.

```javascript
const info = connection.getQueueInfo();
console.log(`Queue length: ${info.queue.length}`);
console.log(`Playing: ${info.isPlaying}`);
console.log(`Volume: ${info.volume}%`);
```

#### `backend.setVolume(volumePercent)`

Sets playback volume. 100 = 100% (normal volume).

```javascript
connection.setVolume(75); // 75% volume
```

#### `backend.moveTo(newChannelId)`

Moves the connection to a different voice channel.

```javascript
await connection.moveTo('NEW_CHANNEL_ID');
```

#### `backend.join(timeoutMs)`

Explicitly joins the voice channel. Usually called automatically by `joinChannel()`.

```javascript
await connection.join(30000);
```

#### `backend.leave()`

Leaves and cleans up. Alias for `destroy()`.

```javascript
connection.leave();
```

#### `backend.getDiagnosticInfo()`

Returns diagnostic information for debugging.

```javascript
console.log(connection.getDiagnosticInfo());
```

### Events

| Event | Arguments | Description |
|-------|-----------|-------------|
| `ready` | `()` | Connection established and ready |
| `disconnect` | `(info)` | Disconnected with details |
| `error` | `(error)` | Error occurred |
| `destroyed` | `()` | Connection destroyed |
| `play` | `()` | Playback started |
| `finish` | `()` | Playback finished |
| `pause` | `()` | Playback paused |
| `resume` | `()` | Playback resumed |

---

## Example Usage

### Guild Voice Channels

```javascript
client.on('messageCreate', async (message) => {
    if (message.content.startsWith('!joinvoice ')) {
        const args = message.content.split(' ');
        const channelId = args[1];

        try {
            const connection = await client.voice.joinChannel(message.guildId, channelId);

            // Play audio immediately
            connection.play('/path/to/audio.mp3', { volume: 100 });

            // Setup queue
            connection.queue('song2.mp3', { volume: 80 });
            connection.queue('song3.mp3', { volume: 90 });

            await message.reply('✅ Connected to voice with queue!');
        } catch (err) {
            await message.reply(`❌ Failed: ${err.message}`);
        }
    }

    if (message.content === '!pause') {
        const connection = client.voice.connections.get(message.guildId);
        if (connection?.pause()) {
            await message.reply('⏸️ Paused');
        }
    }

    if (message.content === '!queueinfo') {
        const connection = client.voice.connections.get(message.guildId);
        if (connection) {
            const info = connection.getQueueInfo();
            await message.reply(`Queue: ${info.queue.length} items`);
        }
    }
});
```

### DM Voice Calls

```javascript
client.on('messageCreate', async (message) => {
    if (message.content === '!callme') {
        // In a DM channel
        if (!message.guildId) {
            try {
                const connection = await client.voice.joinDmChannel(message.channelId);
                await client.voice.playDmAudio(message.channelId, 'ringtone.mp3');
                await message.reply('📞 Calling...');
            } catch (err) {
                await message.reply(`❌ Call failed: ${err.message}`);
            }
        }
    }
});
```

---

## Client Events

| Event | Arguments | Description |
|-------|-----------|-------------|
| `voiceConnectionReady` | `(connection)` | Guild voice connection ready |
| `voiceConnectionDisconnected` | `(info)` | Guild voice disconnected |
| `voiceConnectionError` | `({ guildId, error })` | Guild voice error |
| `voiceConnectionDestroyed` | `({ guildId, channelId })` | Guild voice destroyed |
| `audioPlayerStart` | `(info)` | Audio playback started |
| `audioPlayerFinish` | `(info)` | Audio playback finished |
| `audioPlayerError` | `(info)` | Audio playback error |
| `dmVoiceConnectionReady` | `(connection)` | DM voice connection ready |
| `dmVoiceConnectionDisconnected` | `({ channelId })` | DM voice disconnected |
| `dmVoiceConnectionError` | `({ channelId, error })` | DM voice error |
| `dmVoiceConnectionDestroyed` | `({ channelId })` | DM voice destroyed |
| `dmStreamStarted` | `({ channelId, streamType })` | DM streaming started |
| `dmStreamStopped` | `({ channelId })` | DM streaming stopped |
