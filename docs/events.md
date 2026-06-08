# Events

This document lists all public events currently emitted by slfcrd.

## Usage

```js
const { Client } = require('slfcrd');
const client = new Client();

client.on('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('messageCreate', (message) => {
  console.log(message.content);
});
```

## Client Events

### Core

- `ready` (`void`)
  - Fired when gateway READY is received and initial caches are populated.

- `debug` (`message: string`)
  - Fired for diagnostic messages from client, gateway, managers, and voice internals.

- `error` (`error: Error`)
  - Fired when gateway/login/voice/runtime errors occur.

- `raw` (`event: string`, `data: object`)
  - Fired for unhandled gateway dispatch events.

### Message

- `messageCreate` (`message: Message`)
- `messageUpdate` (`message: Message`)
- `messageDelete` (`payload: { id: string, channelId?: string, guildId?: string }`)

### Guild / Channel

- `guildCreate` (`guild: Guild`)
- `guildDelete` (`payload: { id: string, unavailable?: boolean }`)
- `channelCreate` (`channel: TextChannel`)
- `channelUpdate` (`channel: TextChannel`)
- `channelDelete` (`channelOrPayload: TextChannel | { id: string, guildId?: string }`)

### Gateway Voice Dispatch

These are direct gateway dispatch mirrors:

- `voiceStateUpdate` (`data: object`)
- `voiceServerUpdate` (`data: object`)

## GuildManager-Related Events

Emitted on `client`:

- `guildJoinFailed` (`payload: { inviteCode: string, reason: string, error: string }`)
- `onboardingBypassed` (`payload: { guildId: string }`)
- `verificationBypassed` (`payload: { guildId: string }`)

## Voice Events (Guild)

Emitted on `client`:

- `voiceConnectionReady` (`connection: VoiceConnection`)
  - Fired when guild voice transport is fully ready.

- `voiceConnectionDisconnected` (`payload: { guildId: string, channelId?: string, code?: number, reason?: string, recoverable?: boolean, moved?: boolean }`)
  - Fired when guild voice websocket disconnects.
  - `recoverable: true` means reconnection/move is expected.

- `voiceConnectionError` (`payload: { guildId: string, error: Error }`)

- `voiceConnectionDestroyed` (`payload: { guildId: string, channelId: string }`)
  - Fired when connection is explicitly destroyed.

- `voiceChannelMove` (`payload: { guildId: string, fromChannelId?: string, toChannelId: string }`)
  - Fired when your user is moved to another guild voice channel.

## Voice Events (DM)

Emitted on `client`:

- `dmVoiceConnectionReady` (`connection: VoiceConnection`)
- `dmVoiceConnectionDisconnected` (`payload: { channelId: string }`)
- `dmVoiceConnectionError` (`payload: { channelId: string, error: Error }`)
- `dmVoiceConnectionDestroyed` (`payload: { channelId: string }`)
- `dmStreamStarted` (`payload: { channelId: string, streamType: string }`)
- `dmStreamStopped` (`payload: { channelId: string }`)

## Audio Player Events

Emitted on `client` from `VoiceConnection`:

- `audioPlayerStart` (`payload: { guildId: string | null, channelId: string, isDm: boolean }`)
- `audioPlayerFinish` (`payload: { guildId: string | null, channelId: string, isDm: boolean }`)
- `audioPlayerError` (`payload: { guildId: string | null, channelId: string, isDm: boolean, error: Error }`)

## WebSocketManager Events (`client.ws`)

If you subscribe directly to `client.ws`:

- `ready` (`data: object`)
- `event` (`event: string`, `data: object`)
- `raw` (`payload: object`)
- `debug` (`message: string`)
- `error` (`error: Error`)

## Notes

- Event payload shapes may grow over time; unknown fields should be treated as optional.
- For stability, prefer `client` events unless you need raw protocol access.
