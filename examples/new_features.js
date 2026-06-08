const { Client, CustomStatus, RichPresence } = require('../src/index.js');

// Emulate Discord Client on Mac
const client = new Client({
    os: 'Mac OS X',
    browser: 'Discord Client',
    release_channel: 'ptb'
});

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);

    // Create a Custom Status
    const status = new CustomStatus()
        .setState('Testing interactions')
        .setEmoji('🤖');

    // Create a Rich Presence
    const rpc = new RichPresence()
        .setName('Visual Studio Code')
        .setType(0) // Playing
        .setDetails('Editing examples/new_features.js')
        .setStartTimestamp(Date.now());

    // You can set either the custom status or the RPC
    client.user.setActivity(status);
    console.log('Activity set!');
});

client.on('messageCreate', async (message) => {
    if (message.author.id !== client.user.id) return;

    if (message.content === '!test_button') {
        const reply = await message.reply('I will try to click a button if you reply to one with !click');
    }

    if (message.content === '!click' && message.reference) {
        try {
            // Note: In a real app, you would need to fetch the referenced message first if it wasn't cached
            // For this example, we assume we want to click a specific component ID
            // await referencedMessage.clickButton('some_button_id');
            console.log('Button clicking is supported! Make sure to fetch the message and call .clickButton(id)');
        } catch (err) {
            console.error(err);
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
