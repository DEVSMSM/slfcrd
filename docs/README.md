# slfcrd Documentation

A modern, lightweight Discord selfbot library based on native fetch with enhanced features.

## Quick Start

```javascript
const { Client } = require('slfcrd');

const client = new Client();

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

client.on('messageCreate', async (message) => {
    if (message.content === '!ping') {
        await message.reply('Pong!');
    }
});

client.login('YOUR_USER_TOKEN');
```

## Features

### ✅ Discord.js-style Architecture Foundation
- `BaseClient` + `Client` split for cleaner lifecycle boundaries
- Base manager hierarchy (`BaseManager`, `DataManager`, `CachedManager`)
- Shared `Collection` cache abstraction across managers
- Base structure class for consistent patch/update behavior
- TypeScript declaration support via `typings/index.d.ts`

### ✅ Enhanced Message Handling
- Reactions (add/remove/get reactions)
- Message pinning/unpinning
- Thread creation from messages
- Bulk message deletion
- Enhanced reply/edit with embeds, attachments, components
- Message fetching and refreshing

### ✅ Voice System (Guild + DM)
- **Guild voice**: Single `@discordjs/voice` backend via `GuildVoiceBackend`
- Audio playback with queue system, pause/resume, volume control
- Channel move support
- **DM voice calls**: Custom implementation with screen/video streaming
- Enhanced error handling (permission errors, channel not found, etc.)

### ✅ Guild/Server Management
- Join guilds with invite codes
- Bypass onboarding/screening (attempt)
- Bypass verification (attempt)
- Guild information fetching
- Invite management
- Member/channel/role management

## Documentation Index

### Core Classes
- [Client](Client.md) - Main client class and configuration
- [Message](Message.md) - Message handling with enhanced features
- [Events](events.md) - Full event list including voice and audio events

### Managers
- [GuildManager](GuildManager.md) - Guild operations and bypass features
- [VoiceManager](VoiceManager.md) - Voice connections and audio playback

### Examples
Check the `examples/` directory for working examples:
- `basic.js` - Simple ping-pong bot
- `voice.js` - Voice channel example (guild voice using @discordjs/voice)
- `call.js` - DM voice call example
- `enhanced_features.js` - All new features demonstration
- `advanced.js` - Advanced usage patterns

## Installation

```bash
npm install slfcrd
```

Or clone the repository:

```bash
git clone https://github.com/yourusername/slfcrd.git
cd slfcrd
npm install
```

## Important Notes

### Token Security
Never share your Discord user token. Store it in environment variables:

```bash
export DISCORD_TOKEN="your_token_here"
```

```javascript
client.login(process.env.DISCORD_TOKEN);
```

### Legal Considerations
Selfbotting violates Discord's Terms of Service. Use at your own risk.

### No Captcha Support
Captcha solving functionality has been removed. If a captcha is required, the library will throw an appropriate error.

## Enhanced Features Examples

### Message Reactions
```javascript
await message.react('👍');
const reactors = await message.getReactions('👍');
await message.clearReactions();
```

### Voice Queue System (Guild)
```javascript
const connection = await client.voice.joinChannel(guildId, channelId);
connection.queue('song1.mp3', { volume: 100 });
connection.queue('song2.mp3', { volume: 80 });
connection.pause();
connection.resume();
```

### Guild Join with Bypass
```javascript
const guild = await client.guilds.join('inviteCode', {
    bypassScreening: true,
    bypassVerification: true
});
```

## Error Handling

The library now provides detailed error messages similar to discord.js:

```javascript
try {
    await client.voice.joinChannel(guildId, channelId);
} catch (err) {
    // Enhanced error messages:
    // - "Failed to join voice channel ... connection reached state ... before becoming ready"
    // - "Voice channel not found or doesn't exist"
    // - "Invalid guild ID provided"
    console.error(err.message);
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

ISC License
