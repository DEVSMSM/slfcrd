# GuildManager

Manages guild operations including joining, leaving, and bypassing onboarding/verification.

## Constructor

```javascript
// Accessed through client.guilds
const guildManager = client.guilds;
```

## Properties

### `guildManager.cache`
Map of cached Guild objects (guildId → Guild).

## Methods

### `guildManager.join(inviteCode, options)`
Joins a guild using an invite code.

```javascript
// Basic join
const guild = await client.guilds.join('inviteCode');

// Join with bypass options
const guild = await client.guilds.join('inviteCode', {
    bypassScreening: true,
    bypassVerification: true
});
```

**Options:**
- `bypassScreening` (boolean): Attempt to bypass onboarding/screening
- `bypassVerification` (boolean): Attempt to bypass verification

**Throws:**
- `Error` with detailed message if captcha is required (captcha solving removed)
- `Error` for other Discord API errors

### `guildManager.leave(guildId)`
Leaves a guild.

```javascript
await client.guilds.leave('GUILD_ID');
```

### `guildManager.fetch(guildId)`
Fetches guild information.

```javascript
const guild = await client.guilds.fetch('GUILD_ID');
console.log(guild.name, guild.memberCount);
```

### `guildManager.getPreview(guildId)`
Gets public guild preview without joining.

```javascript
const preview = await client.guilds.getPreview('GUILD_ID');
console.log(preview.name, preview.description);
```

### `guildManager.createInvite(channelId, options)`
Creates an invite for a channel.

```javascript
const invite = await client.guilds.createInvite('CHANNEL_ID', {
    maxAge: 86400, // 24 hours
    maxUses: 10,
    temporary: false,
    unique: true
});
```

**Options:**
- `maxAge` (number): Invite expiry in seconds (0 = never)
- `maxUses` (number): Max uses (0 = unlimited)
- `temporary` (boolean): Temporary membership
- `unique` (boolean): Unique invite

### `guildManager.getInvites(guildId)`
Gets all invites for a guild.

```javascript
const invites = await client.guilds.getInvites('GUILD_ID');
```

### `guildManager.getChannels(guildId)`
Gets all channels in a guild.

```javascript
const channels = await client.guilds.getChannels('GUILD_ID');
```

### `guildManager.getMembers(guildId, options)`
Gets guild members.

```javascript
// Get first 100 members
const members = await client.guilds.getMembers('GUILD_ID', { limit: 100 });

// Get members after a specific user
const members = await client.guilds.getMembers('GUILD_ID', { 
    limit: 50,
    after: 'USER_ID'
});
```

### `guildManager.getBans(guildId)`
Gets guild bans.

```javascript
const bans = await client.guilds.getBans('GUILD_ID');
```

### `guildManager.getRoles(guildId)`
Gets guild roles.

```javascript
const roles = await client.guilds.getRoles('GUILD_ID');
```

### `guildManager.search(query, options)`
Searches for guilds by name.

```javascript
const results = await client.guilds.search('Gaming Community', {
    limit: 25
});
```

**Note:** This endpoint may be rate limited or require special permissions.

## Bypass Features

### Onboarding/Screening Bypass
When `bypassScreening: true` is passed to `join()`, the manager will:
1. Detect if guild has onboarding enabled
2. Get onboarding prompts
3. Automatically submit responses (first option for each prompt)
4. Mark onboarding as completed

### Verification Bypass
When `bypassVerification: true` is passed to `join()`, the manager will:
1. Check guild verification level
2. Attempt to submit verification if required

**Note:** Bypass features may not work for all guilds and verification methods.

## Example Usage

```javascript
client.on('messageCreate', async (message) => {
    if (message.content.startsWith('!joinguild ')) {
        const inviteCode = message.content.split(' ')[1];
        
        try {
            const guild = await client.guilds.join(inviteCode, {
                bypassScreening: true,
                bypassVerification: false
            });
            
            await message.reply(`✅ Joined **${guild.name}**!`);
        } catch (err) {
            await message.reply(`❌ Failed to join: ${err.message}`);
        }
    }
    
    if (message.content.startsWith('!guildinfo ')) {
        const guildId = message.content.split(' ')[1];
        const guild = await client.guilds.fetch(guildId);
        
        if (guild) {
            await message.reply(`**${guild.name}**\nMembers: ${guild.memberCount}\nOwner: ${guild.ownerId}`);
        }
    }
});