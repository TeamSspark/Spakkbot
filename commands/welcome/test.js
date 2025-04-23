const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { createSuccessEmbed, createErrorEmbed, createWelcomeEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'welcome',
    data: new SlashCommandBuilder()
        .setName('welcome-test')
        .setDescription('Test the welcome system')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    
    async execute(interaction) {
        await interaction.deferReply();
        
        try {
            const guildData = await Guild.findOne({ guildId: interaction.guild.id });
            
            if (!guildData || !guildData.welcome.enabled) {
                await interaction.editReply({ 
                    embeds: [createErrorEmbed('Welcome system is not enabled. Use `/welcome setup` first.')] 
                });
                return;
            }
            
            const welcomeChannel = interaction.guild.channels.cache.get(guildData.welcome.channelId);
            
            if (!welcomeChannel) {
                await interaction.editReply({ 
                    embeds: [createErrorEmbed('Welcome channel not found. Please update your welcome configuration.')] 
                });
                return;
            }
            
            // Replace placeholders in welcome message
            let welcomeMessage = guildData.welcome.message
                .replace(/{user}/g, interaction.user.toString())
                .replace(/{username}/g, interaction.user.username)
                .replace(/{server}/g, interaction.guild.name)
                .replace(/{count}/g, interaction.guild.memberCount.toString());
            
            // Send test welcome message
            if (guildData.premium && guildData.welcome.imageEnabled && guildData.welcome.imageUrl) {
                // Premium feature: Welcome with image
                const welcomeEmbed = createWelcomeEmbed(interaction.member, welcomeMessage, guildData.welcome.imageUrl);
                await welcomeChannel.send({ embeds: [welcomeEmbed] });
            } else {
                // Regular welcome message (no image)
                await welcomeChannel.send({ content: welcomeMessage });
            }
            
            // Test DM if enabled
            if (guildData.welcome.dmEnabled) {
                try {
                    let dmMessage = guildData.welcome.dmMessage
                        .replace(/{user}/g, interaction.user.toString())
                        .replace(/{username}/g, interaction.user.username)
                        .replace(/{server}/g, interaction.guild.name)
                        .replace(/{count}/g, interaction.guild.memberCount.toString());
                    
                    await interaction.user.send({ 
                        embeds: [{
                            title: `Welcome to ${interaction.guild.name}!`,
                            description: dmMessage,
                            color: 0x57F287,
                            timestamp: new Date()
                        }]
                    });
                } catch (error) {
                    console.error('Failed to send test DM:', error);
                    await interaction.editReply({
                        embeds: [
                            createSuccessEmbed('Welcome message test sent successfully!'),
                            createErrorEmbed('Failed to send test DM. You might have DMs disabled.')
                        ]
                    });
                    return;
                }
            }
            
            await interaction.editReply({ 
                embeds: [createSuccessEmbed('Welcome message test sent successfully!')] 
            });
            
        } catch (error) {
            console.error('Error in welcome test command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while testing the welcome system.')] 
            });
        }
    },
};
