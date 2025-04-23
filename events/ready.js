const { ActivityType } = require('discord.js');

module.exports = {
    name: 'ready',
    once: true,
    execute(client) {
        console.log(`Ready! Logged in as ${client.user.tag}`);
        
        // Set the bot's presence
        client.user.setPresence({
            activities: [{ name: '/welcome setup', type: ActivityType.Playing }],
            status: 'online',
        });
        
        console.log(`Bot is serving ${client.guilds.cache.size} servers`);
    },
};
