const { Client } = require('../src/index');
const path = require('path');

function formatError(error) {
    if (!error) return 'Unknown error';
    const parts = [];
    let current = error;
    let depth = 0;
    while (current && depth < 6) {
        if (current instanceof Error) {
            parts.push(current.message || current.name || 'Unknown error');
            current = current.cause;
        } else {
            parts.push(String(current));
            break;
        }
        depth += 1;
    }
    return parts.join(' | cause: ');
}

// Hide known third-party DEP0169 noise from @discordjs/opus on newer Node versions.
const originalEmitWarning = process.emitWarning;
process.emitWarning = function emitWarningFiltered(warning, ...args) {
    const explicitCode = args.length >= 2 ? args[1] : undefined;
    const warningCode = typeof warning === 'object' && warning ? warning.code : explicitCode;
    if (warningCode === 'DEP0169') return;
    return originalEmitWarning.call(process, warning, ...args);
};

const client = new Client({
    voice: {
        daveDebug: true
    }
});

// Show ALL debug messages related to voice/DAVE/audio
client.on('debug', (msg) => {
    if (
        msg.includes('[GuildVoiceBackend]') ||
        msg.includes('[VoiceManager]') ||
        msg.includes('[DaveSession]') ||
        msg.includes('audio') ||
        msg.includes('DAVE') ||
        msg.includes('packet') ||
        msg.includes('Playing') ||
        msg.includes('Sent')
    ) {
        console.log('  [DEBUG]', msg);
    }
});

client.once('ready', async () => {
    try {
        console.log(`Logged in as ${client.user.tag}`);
        client.user.setStatus('online');

        // IMPORTANT: Set these environment variables or replace with valid IDs
        const guildId = process.env.GUILD_ID || 'YOUR_GUILD_ID';
        const channelId = process.env.VOICE_CHANNEL_ID || 'YOUR_VOICE_CHANNEL_ID';

        if (guildId === 'YOUR_GUILD_ID' || channelId === 'YOUR_VOICE_CHANNEL_ID') {
            console.error('Please set GUILD_ID and VOICE_CHANNEL_ID environment variables.');
            process.exit(1);
        }

        console.log(`Joining voice channel ${channelId} in guild ${guildId}...`);
        const connection = await client.voice.joinChannel(guildId, channelId);

        console.log('Voice connection established!');

        const audioPath = path.join(__dirname, 'lmfao.mp3');
        console.log(`Playing file: ${audioPath}`);

        connection.setVolume(100);
        connection.play(audioPath);

        connection.once('finish', () => {
            console.log('Audio playback finished!');
            try {
                if (client.voice.connections.has(guildId)) {
                    client.voice.leaveChannel(guildId);
                    console.log('Left voice channel.');
                }
            } catch (error) {
                console.error('Failed while leaving voice channel:', error);
            }
        });
    } catch (error) {
        console.error('Voice example failed:', error);
        client.destroy();
    }
});

client.on('error', (error) => {
    console.error('Client error:', error);
});

// IMPORTANT: Use environment variable for your token!
const TOKEN = process.env.DISCORD_TOKEN || 'YOUR_USER_TOKEN';
if (TOKEN === 'YOUR_USER_TOKEN') {
    console.error('Please set your Discord token: export DISCORD_TOKEN="your_token_here"');
    process.exit(1);
}

client.login(TOKEN);
