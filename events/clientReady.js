const { Events, ActivityType } = require('discord.js');
const { supportServer } = require('../config.json');

module.exports = {
    name: Events.ClientReady,
    once: true,
    execute(client) {
        console.log(`Presence handler started for ${client.user.tag}`);

        const getActivities = () => [
            { name: `${client.commands.size} commands`, type: ActivityType.Playing },
            { name: `${client.guilds.cache.size} servers`, type: ActivityType.Watching },
            { name: `${client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0)} users`, type: ActivityType.Playing },
        ];

        let index = 0;

        const updatePresence = () => {
            try {
                const activities = getActivities();
                const activity = activities[index];
                client.user.setPresence({
                    activities: [{ name: activity.name, type: activity.type, url: activity.url }],
                    status: 'idle'
                });
                index = (index + 1) % activities.length;
            } catch (error) {
                console.error(`Error updating presence: ${error.message}`);
            }
        };

        updatePresence();

        setInterval(updatePresence, 5 * 1000);
    },
};