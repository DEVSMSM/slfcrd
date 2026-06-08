const { Client } = require('../src/index');
const path = require('path');

// Use WHATWG URL API when needed
const { URL } = require('url');

const client = new Client();

client.on('ready', () => {
    console.log(`✅ Successfully logged in as ${client.user.tag}!`);
    console.log('🎯 Enhanced features are now available:');
    console.log('1. Better message handling (reactions, pinning, threads)');
    console.log('2. Voice improvements (pause/resume, queue system)');
    console.log('3. Guild management with bypass onboarding');

    // Set custom status
    client.user.setStatus('online');
});

// client.on('debug', console.log);
// client.on('error', console.error);

client.on('messageCreate', async (message) => {
    // Only react to our own messages
    // if (message.author.id !== client.user.id) return;

    // Enhanced message handling examples
    if (message.content === '!test_reactions') {
        await message.reply('Testing reactions!');
        // Add reactions to the replied message
        const reply = await message.channel.send('React to this message!');
        await reply.react('👍');
        await reply.react('👎');
        await reply.react('❤️');
    }

    if (message.content === '!test_pin') {
        const testMsg = await message.channel.send('This message will be pinned!');
        await testMsg.pin();
        await message.reply('Message pinned! Use !test_unpin to unpin it.');
    }

    if (message.content === '!test_unpin') {
        // In a real scenario, you'd need to fetch the pinned message first
        await message.reply('Unpinning feature requires fetching the message first.');
    }

    if (message.content === '!test_thread') {
        const threadMsg = await message.channel.send('Creating a thread from this message...');
        try {
            const thread = await threadMsg.startThread({
                name: 'Discussion Thread',
                autoArchiveDuration: 60 // 1 hour
            });
            await message.reply(`Thread created: ${thread.name}`);
        } catch (err) {
            await message.reply(`Failed to create thread: ${err.message}`);
        }
    }

    if (message.content === '!test_bulk_delete') {
        // First, send some test messages
        const messages = [];
        for (let i = 1; i <= 5; i++) {
            const msg = await message.channel.send(`Test message ${i} for bulk delete`);
            messages.push(msg.id);
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        await message.reply(`Sent 5 test messages. Bulk deleting in 3 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 3000));

        try {
            // Note: bulkDelete is a static method
            await require('../src/structures/Message').bulkDelete(
                message.channelId,
                messages,
                client
            );
            await message.reply('Bulk delete completed!');
        } catch (err) {
            await message.reply(`Bulk delete failed: ${err.message}`);
        }
    }

    // Voice command examples - using GuildVoiceBackend (single @discordjs/voice backend)
    if (message.content.startsWith('!join_voice ')) {
        const args = message.content.split(' ');
        const channelId = args[1];

        if (!channelId) return message.reply('Please provide a voice channel ID!');
        if (!message.guildId) return message.reply('This command must be used in a server!');

        try {
            await message.reply(`Joining voice channel ${channelId}...`);
            const connection = await client.voice.joinChannel(message.guildId, channelId);
            await message.reply(`✅ Connected to voice!`);

            // Demo: Queue system
            connection.queue(path.join(__dirname, 'lmfao.mp3'), { volume: 100 });
            connection.queue(path.join(__dirname, 'lmfao.mp3'), { volume: 80 });

            await message.reply(`✅ Added 2 audio files to queue. Use !pause, !resume, !skip, !queue_info`);

        } catch (err) {
            await message.reply(`❌ Failed to join voice: ${err.message}`);
        }
    }

    if (message.content === '!pause') {
        if (!message.guildId) return;

        const connection = client.voice.connections.get(message.guildId);
        if (connection) {
            if (connection.pause()) {
                await message.reply('⏸️ Playback paused.');
            } else {
                await message.reply('❌ Could not pause (already paused or not playing).');
            }
        } else {
            await message.reply('❌ Not connected to a voice channel.');
        }
    }

    if (message.content === '!resume') {
        if (!message.guildId) return;

        const connection = client.voice.connections.get(message.guildId);
        if (connection) {
            if (connection.resume()) {
                await message.reply('▶️ Playback resumed.');
            } else {
                await message.reply('❌ Could not resume (not paused or not playing).');
            }
        } else {
            await message.reply('❌ Not connected to a voice channel.');
        }
    }

    if (message.content === '!skip') {
        if (!message.guildId) return;

        const connection = client.voice.connections.get(message.guildId);
        if (connection) {
            connection.skip();
            await message.reply('⏭️ Skipped to next in queue.');
        } else {
            await message.reply('❌ Not connected to a voice channel.');
        }
    }

    if (message.content === '!queue_info') {
        if (!message.guildId) return;

        const connection = client.voice.connections.get(message.guildId);
        if (connection) {
            const queueInfo = connection.getQueueInfo();
            await message.reply(`Queue info:\n- Playing: ${queueInfo.isPlaying}\n- Paused: ${queueInfo.isPaused}\n- Volume: ${queueInfo.volume}%\n- Queue length: ${queueInfo.queue.length}`);
        } else {
            await message.reply('❌ Not connected to a voice channel.');
        }
    }

    if (message.content === '!leave_voice') {
        if (!message.guildId) return;

        client.voice.leaveChannel(message.guildId);
        await message.reply('👋 Left voice channel.');
    }

    // Guild management examples
    if (message.content.startsWith('!join_guild ')) {
        const args = message.content.split(' ');
        const inviteCode = args[1];

        if (!inviteCode) return message.reply('Please provide an invite code!');

        try {
            await message.reply(`Attempting to join guild with invite ${inviteCode}...`);

            // Try to join with bypass options
            const guild = await client.guilds.join(inviteCode, {
                bypassScreening: true,
                bypassVerification: true
            });

            if (guild) {
                await message.reply(`✅ Successfully joined guild: **${guild.name}** (${guild.id})`);
            } else {
                await message.reply('❌ Failed to join guild (unknown error).');
            }
        } catch (err) {
            await message.reply(`❌ Failed to join guild: ${err.message}`);
        }
    }

    if (message.content.startsWith('!guild_info ')) {
        const args = message.content.split(' ');
        const guildId = args[1];

        if (!guildId) return message.reply('Please provide a guild ID!');

        try {
            await message.reply(`Fetching guild info for ${guildId}...`);
            const guild = await client.guilds.fetch(guildId);

            if (guild) {
                await message.reply(`Guild: **${guild.name}**\nID: ${guild.id}\nOwner: ${guild.ownerId}\nMembers: ${guild.memberCount || 'Unknown'}`);
            } else {
                await message.reply('❌ Guild not found or no access.');
            }
        } catch (err) {
            await message.reply(`❌ Failed to fetch guild: ${err.message}`);
        }
    }

    if (message.content === '!help_enhanced') {
        const helpText = `
🎯 **Enhanced slfcrd Features** 🎯

**Message Handling:**
- !test_reactions - Test message reactions
- !test_pin - Pin a message
- !test_thread - Create a thread
- !test_bulk_delete - Bulk delete messages

**Voice Features:**
- !join_voice <channelId> - Join voice channel with queue system
- !pause - Pause playback
- !resume - Resume playback
- !skip - Skip to next in queue
- !queue_info - Get queue information
- !leave_voice - Leave voice channel

**Guild Management:**
- !join_guild <inviteCode> - Join guild with bypass options
- !guild_info <guildId> - Get guild information
- !leave_guild - Leave current guild

All features include better error handling and enhanced capabilities!
`;
        await message.reply(helpText);
    }
});

// Handle voice connection events
client.on('voiceConnectionReady', (connection) => {
    console.log(`✅ Voice connection ready for guild ${connection.guildId}`);
});

client.on('voiceConnectionError', ({ guildId, error }) => {
    console.error(`❌ Voice connection error for guild ${guildId}:`, error);
});

// IMPORTANT: Use environment variable for your token!
// Never hardcode your Discord token.
const TOKEN = process.env.DISCORD_TOKEN || 'YOUR_USER_TOKEN';
if (TOKEN === 'YOUR_USER_TOKEN') {
    console.error('Please set your Discord token:');
    console.error('  export DISCORD_TOKEN="your_token_here"');
    process.exit(1);
}

client.login(TOKEN);

console.log('🚀 Enhanced slfcrd example loaded!');
console.log('Use !help_enhanced to see all available commands.');
