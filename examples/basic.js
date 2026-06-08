const { Client } = require('../src/index');

const client = new Client();

client.on('ready', () => {
    console.log(`Bot has started, logging in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    // Only react if the message is from ourselves
    if (message.author.id !== client.user.id) return;

    if (message.content === '!ping') {
        const reply = await message.reply('Pong! 🏓');
        console.log(`Replied to !ping: Message ID ${reply.id}`);
    }
});

// IMPORTANT: Use environment variable for your token!
// Never hardcode your Discord token.
const TOKEN = process.env.DISCORD_TOKEN || 'YOUR_USER_TOKEN';
if (TOKEN === 'YOUR_USER_TOKEN') {
    console.error('Please set your Discord token:');
    console.error('  export DISCORD_TOKEN="your_token_here"');
    console.error('  Or edit this file and replace YOUR_USER_TOKEN');
    process.exit(1);
}

client.login(TOKEN);
