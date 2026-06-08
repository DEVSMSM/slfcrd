const { Client } = require('../src/index');

const client = new Client();

client.on('ready', () => {
    console.log(`Successfully logged in as ${client.user.tag}`);

    // Set custom status
    client.user.setPresence({
        status: 'dnd', // do not disturb
        activities: [{
            name: 'Testing slfcrd!',
            type: 0 // Playing
        }]
    });
    console.log('Presence updated to DnD with a custom game.');
});

client.on('messageCreate', async (message) => {
    // Only trigger on our own messages
    if (message.author.id !== client.user.id) return;

    // Command to join a server via invite!
    // Usage: !join djs (where djs is the invite code)
    if (message.content.startsWith('!join ')) {
        const inviteCode = message.content.split(' ')[1];
        if (!inviteCode) return message.reply('Please provide an invite code!');

        try {
            const guild = await client.guilds.join(inviteCode);
            if (guild) {
                await message.reply(`Successfully joined server: **${guild.name}**`);
                console.log(`Joined server: ${guild.name} (${guild.id})`);
            } else {
                await message.reply('Failed to join server. The code might be invalid.');
            }
        } catch (error) {
            console.error(error);
            await message.reply(`Error joining server: ${error.message}`);
        }
    }

    // Command to natively leave the server
    // Usage: !leave
    if (message.content === '!leave') {
        if (!message.guildId) return message.reply('Run this command inside a server!');
        
        try {
            await client.guilds.leave(message.guildId);
            console.log(`Left guild: ${message.guildId}`);
        } catch (error) {
            console.error('Failed to leave guild', error);
        }
    }
});

// IMPORTANT: Use environment variable for your token!
const TOKEN = process.env.DISCORD_TOKEN || 'YOUR_USER_TOKEN';
if (TOKEN === 'YOUR_USER_TOKEN') {
    console.error('Please set your Discord token:');
    console.error('  export DISCORD_TOKEN="your_token_here"');
    process.exit(1);
}

client.login(TOKEN);
