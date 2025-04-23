const { EmbedBuilder } = require('discord.js');
const Guild = require('../models/guildSchema');
const { colors } = require('../config');
const { createWelcomeEmbed } = require('../utils/embeds');

module.exports = {
    name: 'guildMemberAdd',
    async execute(member, client) {
        try {
            // Get guild settings from database
            const guildData = await Guild.findOne({ guildId: member.guild.id });
            
            // If no data or welcome not enabled, return
            if (!guildData || !guildData.welcome.enabled) return;
            
            // Send welcome message to the welcome channel if configured
            if (guildData.welcome.channelId) {
                const welcomeChannel = member.guild.channels.cache.get(guildData.welcome.channelId);
                
                if (welcomeChannel) {
                    // Replace placeholders in welcome message
                    let welcomeMessage = guildData.welcome.message
                        .replace(/{user}/g, member.toString())
                        .replace(/{username}/g, member.user.username)
                        .replace(/{server}/g, member.guild.name)
                        .replace(/{count}/g, member.guild.memberCount.toString());
                    
                    // Create welcome embed
                    if (guildData.premium && guildData.welcome.imageEnabled && guildData.welcome.imageUrl) {
                        // Premium feature: Welcome with image
                        const welcomeEmbed = createWelcomeEmbed(member, welcomeMessage, guildData.welcome.imageUrl);
                        await welcomeChannel.send({ embeds: [welcomeEmbed] });
                    } else {
                        // Regular welcome message (no image)
                        await welcomeChannel.send({ content: welcomeMessage });
                    }
                }
            }
            
            // Send DM to the new member if enabled
            if (guildData.welcome.dmEnabled && guildData.welcome.dmMessage) {
                try {
                    let dmMessage = guildData.welcome.dmMessage
                        .replace(/{user}/g, member.toString())
                        .replace(/{username}/g, member.user.username)
                        .replace(/{server}/g, member.guild.name)
                        .replace(/{count}/g, member.guild.memberCount.toString());
                    
                    const dmEmbed = new EmbedBuilder()
                        .setColor(colors.primary)
                        .setTitle(`Welcome to ${member.guild.name}!`)
                        .setDescription(dmMessage)
                        .setTimestamp();
                    
                    await member.send({ embeds: [dmEmbed] });
                } catch (error) {
                    console.error(`Failed to send DM to new member in ${member.guild.name}:`, error);
                    // Continue execution even if DM fails (user might have DMs disabled)
                }
            }
        } catch (error) {
            console.error(`Error in guildMemberAdd event for guild ${member.guild.id}:`, error);
        }
    },
};
