const { EmbedBuilder } = require('discord.js');
const triggerSchema = require('../schemas/trigger');

module.exports = {
    name: 'messageCreate',
    async execute(message) {
        // Ignore bots and DMs
        if (message.author.bot || !message.guild) return;

        try {
            // Fetch all triggers for the guild
            const triggers = await triggerSchema.find({ guildID: message.guild.id });
            if (triggers.length === 0) return;

            const content = message.content;

            for (const trigger of triggers) {
                let matches = false;
                const triggerName = trigger.name;

                if (trigger.isRegex) {
                    // Handle regex triggers
                    try {
                        const regex = new RegExp(triggerName.slice(1, -1), trigger.caseSensitive ? '' : 'i');
                        matches = regex.test(content);
                    } catch (e) {
                        console.error(`Invalid regex for trigger ${triggerName}:`, e);
                        continue;
                    }
                } else if (trigger.exactMatch) {
                    // Exact match
                    matches = trigger.caseSensitive
                        ? content === triggerName
                        : content.toLowerCase() === triggerName.toLowerCase();
                } else {
                    // Partial match
                    matches = trigger.caseSensitive
                        ? content.includes(triggerName)
                        : content.toLowerCase().includes(triggerName.toLowerCase());
                }

                if (matches) {
                    // Send response based on type
                    if (trigger.type === 'embed') {
                        const embed = new EmbedBuilder()
                            .setColor('#0099FF')
                            .setDescription(trigger.response);
                        await message.channel.send({ embeds: [embed] });
                    } else {
                        await message.channel.send(trigger.response);
                    }
                    break; // Stop after first match to avoid multiple responses
                }
            }
        } catch (error) {
            console.error('Error processing message for triggers:', error);
        }
    },
};