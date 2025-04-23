const { EmbedBuilder } = require('discord.js');
const Guild = require('../models/guildSchema');
const { colors } = require('../config');
const { createFarewellEmbed } = require('../utils/embeds');

module.exports = {
    name: 'guildMemberRemove',
    async execute(member, client) {
        try {
            // Get guild settings from database
            const guildData = await Guild.findOne({ guildId: member.guild.id });
            
            // If no data or farewell not enabled, return
            if (!guildData || !guildData.farewell.enabled) return;
            
            // Send farewell message to the farewell channel if configured
            if (guildData.farewell.channelId) {
                const farewellChannel = member.guild.channels.cache.get(guildData.farewell.channelId);
                
                if (farewellChannel) {
                    // Replace placeholders in farewell message
                    let farewellMessage = guildData.farewell.message
                        .replace(/{user}/g, member.user.tag) // Can't use mention because user left
                        .replace(/{username}/g, member.user.username)
                        .replace(/{server}/g, member.guild.name)
                        .replace(/{count}/g, member.guild.memberCount.toString());
                    
                    // Create farewell embed
                    if (guildData.premium && guildData.farewell.imageEnabled && guildData.farewell.imageUrl) {
                        // Premium feature: Farewell with image
                        const farewellEmbed = createFarewellEmbed(member, farewellMessage, guildData.farewell.imageUrl);
                        await farewellChannel.send({ embeds: [farewellEmbed] });
                    } else {
                        // Regular farewell message (no image)
                        await farewellChannel.send({ content: farewellMessage });
                    }
                }
            }
        } catch (error) {
            console.error(`Error in guildMemberRemove event for guild ${member.guild.id}:`, error);
        }
    },
};
