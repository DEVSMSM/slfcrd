# Message

Represents a Discord message with enhanced handling capabilities.

## Constructor

```javascript
// Created by the client when receiving message events
const message = new Message(client, data);
```

## Properties

| Property | Type | Description |
|----------|------|-------------|
| `id` | `string` | Message ID |
| `channelId` | `string` | Channel ID where message was sent |
| `guildId` | `string` | Guild ID (null for DMs) |
| `content` | `string` | Message content |
| `author` | `User` | Message author |
| `timestamp` | `Date` | When message was created |
| `embeds` | `Array` | Message embeds |
| `attachments` | `Array` | Message attachments |
| `mentions` | `Array` | User mentions |
| `reactions` | `Array` | Message reactions |
| `pinned` | `boolean` | Whether message is pinned |
| `components` | `Array` | Message components (buttons, select menus) |
| `type` | `number` | Message type |
| `flags` | `number` | Message flags |

## Methods

### `message.reply(content, options)`
Replies to this message.

```javascript
// Simple reply
await message.reply('Hello!');

// Reply with embeds
await message.reply({
  content: 'Check this out!',
  embeds: [embed]
});

// With options
await message.reply('Hello!', {
  embeds: [embed],
  components: [buttonRow],
  attachments: [...]
});
```

### `message.edit(content, options)`
Edits this message.

```javascript
await message.edit('Updated content!');

// With options
await message.edit('Updated!', {
  embeds: [newEmbed],
  components: [],
  flags: 4 // Suppress notifications
});
```

### `message.delete()`
Deletes this message.

```javascript
await message.delete();
```

### `message.react(emoji)`
Adds a reaction to the message.

```javascript
await message.react('👍');
await message.react('custom:1234567890'); // Custom emoji
```

### `message.removeReaction(emoji, userId)`
Removes a reaction.

```javascript
// Remove own reaction
await message.removeReaction('👍');

// Remove specific user's reaction
await message.removeReaction('👍', 'USER_ID');
```

### `message.getReactions(emoji)`
Gets users who reacted with an emoji.

```javascript
const reactors = await message.getReactions('👍');
```

### `message.clearReactions()`
Clears all reactions from the message.

```javascript
await message.clearReactions();
```

### `message.pin()`
Pins the message.

```javascript
await message.pin();
```

### `message.unpin()`
Unpins the message.

```javascript
await message.unpin();
```

### `message.crosspost()`
Crossposts (publishes) the message to announcement channels.

```javascript
await message.crosspost();
```

### `message.startThread(options)`
Creates a thread from this message.

```javascript
const thread = await message.startThread({
  name: 'Discussion',
  autoArchiveDuration: 60, // 1 hour
  rateLimitPerUser: 5 // 5 seconds
});
```

### `message.fetch()`
Refreshes message data from Discord.

```javascript
await message.fetch(); // Updates all properties
```

### `message.clickButton(customId)`
Clicks a button on the message.

```javascript
await message.clickButton('button_123');
```

### `message.selectMenu(customId, values)`
Selects options in a select menu.

```javascript
await message.selectMenu('menu_123', ['option1', 'option2']);
```

## Static Methods

### `Message.bulkDelete(channelId, messageIds, client)`
Bulk deletes messages (2-100 messages).

```javascript
const { Message } = require('slfcrd');

await Message.bulkDelete(
  'CHANNEL_ID',
  ['MSG1', 'MSG2', 'MSG3'],
  client
);
```

## Example Usage

```javascript
client.on('messageCreate', async (message) => {
  if (message.content === '!react') {
    await message.react('🔥');
    await message.react('❤️');
  }
  
  if (message.content === '!pinme') {
    await message.pin();
    await message.reply('Pinned!');
  }
  
  if (message.content === '!thread') {
    const thread = await message.startThread({
      name: 'Discussion',
      autoArchiveDuration: 1440 // 24 hours
    });
  }
});