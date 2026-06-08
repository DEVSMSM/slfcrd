# slfcrd

A modern, lightweight, and powerful Discord selfbot library based on native fetch, designed with a focus on efficiency and a Discord.js-like developer experience.

## 🚀 Features

- **Discord.js-style Architecture**: Familiar manager-based cache and structure patterns.
- **Enhanced Message Handling**: Full support for reactions, pinning, threads, and bulk deletion.
- **Robust Voice System**:
  - **Guild Voice**: Powered by `@discordjs/voice` with a built-in queue system, volume control, and move handling.
  - **DM Voice**: Specialized custom implementation for DM calls, including screen and video streaming support.
- **Guild Management**: Advanced guild joining with optional bypass for onboarding and verification.
- **Modern Internals**: Built on native fetch for minimal dependencies and high performance.
- **TypeScript Support**: Full type definitions included for a superior development experience.
- **Detailed Error Handling**: Custom `DiscordAPIError` and structured error utilities for precise debugging.

## 📦 Installation

```bash
npm install slfcrd
```

## 🛠️ Quick Start

```javascript
const { Client } = require('slfcrd');

const client = new Client();

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

client.on('messageCreate', async (message) => {
    // Only respond to our own messages
    if (message.author.id !== client.user.id) return;

    if (message.content === '!ping') {
        await message.reply('Pong! 🏓');
    }
});

// It is highly recommended to use environment variables for your token
client.login(process.env.DISCORD_TOKEN);
```

## 📖 Documentation

For detailed guides and API references, check out the documentation on GitHub:

- [**Client**](https://github.com/DEVSMSM/slfcrd/blob/main/docs/Client.md): Main client class, options, and properties.
- [**Message**](https://github.com/DEVSMSM/slfcrd/blob/main/docs/Message.md): Advanced message manipulation and interaction.
- [**VoiceManager**](https://github.com/DEVSMSM/slfcrd/blob/main/docs/VoiceManager.md): Guild and DM voice connections and audio playback.
- [**GuildManager**](https://github.com/DEVSMSM/slfcrd/blob/main/docs/GuildManager.md): Server management and bypass features.
- [**Events**](https://github.com/DEVSMSM/slfcrd/blob/main/docs/events.md): Comprehensive list of all emitted events.

## 🌟 Examples

Ready-to-use scripts available in the [GitHub Repository](https://github.com/DEVSMSM/slfcrd/tree/main/examples):
- [basic.js](https://github.com/DEVSMSM/slfcrd/blob/main/examples/basic.js): Simple ping-pong example.
- [voice.js](https://github.com/DEVSMSM/slfcrd/blob/main/examples/voice.js): Guild voice connection with audio playback and queue.
- [call.js](https://github.com/DEVSMSM/slfcrd/blob/main/examples/call.js): DM voice call and streaming.
- [enhanced_features.js](https://github.com/DEVSMSM/slfcrd/blob/main/examples/enhanced_features.js): Demonstration of reactions, pinning, and threads.

## ⚠️ Important Notes

### Security
**Never share your user token.** We recommend storing your token in a `.env` file (and ensuring it's in your `.gitignore`) or using system environment variables.

### Terms of Service
Selfbotting is against Discord's Terms of Service. This library is for educational purposes. Use it responsibly and at your own risk.

### Captcha
This library does not support automated captcha solving. If Discord requires a captcha for an action (like joining a guild), the library will throw a descriptive error.

## 📜 License

ISC License
