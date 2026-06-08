const Discord = require('../src');
const client = new Discord.Client();

const DM_CHANNEL_ID = process.env.DM_CHANNEL_ID || 'YOUR_DM_CHANNEL_ID';

client.on('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);

    if (DM_CHANNEL_ID === 'YOUR_DM_CHANNEL_ID') {
        console.error('Please set your DM channel ID:');
        console.error('  export DM_CHANNEL_ID="your_dm_channel_id"');
        process.exit(1);
    }

    try {
        // Join a DM voice call
        console.log('Joining DM voice call...');
        const connection = await client.voice.joinDmChannel(DM_CHANNEL_ID);
        console.log('Voice connection ready and joined!');

        // Small delay to ensure everything is settled
        await new Promise(r => setTimeout(r, 1000));

        // Play audio in DM using lmfao.mp3
        console.log('Playing audio (lmfao.mp3) at 100% volume...');
        await client.voice.playDmAudio(DM_CHANNEL_ID, './examples/lmfao.mp3');
        await client.voice.setDmVolume(DM_CHANNEL_ID, 150);
        console.log('Audio playback finished!');

        // Example: Stream in DM (screen sharing)
        // Uncomment to enable streaming:
        // console.log('Starting screen share...');
        // await client.voice.streamInDm(DM_CHANNEL_ID, 'screen');
        //
        // // Stop streaming after 30 seconds
        // setTimeout(async () => {
        //     await client.voice.stopStreamInDm(DM_CHANNEL_ID);
        //     console.log('Stopped streaming');
        // }, 30000);

        // Leave DM call after audio finishes
        console.log('Leaving DM channel...');
        client.voice.leaveDmChannel(DM_CHANNEL_ID);
        console.log('Left DM channel');

        // Disconnect after a short delay
        setTimeout(() => {
            process.exit(0);
        }, 2000);

    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
});

// Error handling
client.on('error', console.error);
client.on('debug', (msg) => console.log('Debug:', msg));

// DM voice events
client.on('dmVoiceConnectionReady', (connection) => {
    console.log('DM Voice connection is ready!');
});

client.on('dmVoiceConnectionDisconnected', (data) => {
    console.log('DM Voice disconnected:', data);
});

client.on('dmStreamStarted', (data) => {
    console.log('DM Stream started:', data);
});

client.on('dmStreamStopped', (data) => {
    console.log('DM Stream stopped:', data);
});

// IMPORTANT: Use environment variable for your token!
// Never hardcode your Discord token.
const TOKEN = process.env.DISCORD_TOKEN || 'YOUR_USER_TOKEN';
if (TOKEN === 'YOUR_USER_TOKEN') {
    console.error('Please set your Discord token:');
    console.error('  export DISCORD_TOKEN="your_token_here"');
    process.exit(1);
}

// Login
console.log('Logging in...');
client.login(TOKEN);
