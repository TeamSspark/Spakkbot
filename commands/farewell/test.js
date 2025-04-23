const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { createSuccessEmbed, createErrorEmbed, createFarewellEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'farewell',
    data: new SlashCommandBuilder()
        .setName('farewell-test')
        .setDescription('Test the farewell system')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    
    async execute(interaction) {
        await interaction.deferReply();
        
        try {
            const guildData = await Guild.findOne({ guildId: interaction.guild.id });
            
            if (!guildData || !guildData.farewell.enabled) {
                await interaction.editReply({ 
                    embeds: [createErrorEmbed('Farewell system is not enabled. Use `/farewell setup` first.')] 
                });
                return;
            }
            
            const farewellChannel = interaction.guild.channels.cache.get(guildData.farewell.channelId);
            
            if (!farewellChannel) {
                await interaction.editReply({ 
                    embeds: [createErrorEmbed('Farewell channel not found. Please update your farewell configuration.')] 
                });
                return;
            }
            
            // Replace placeholders in farewell message
            let farewellMessage = guildData.farewell.message
                .replace(/{user}/g, interaction.user.tag) // Using tag instead of mention for farewell
                .replace(/{username}/g, interaction.user.username)
                .replace(/{server}/g, interaction.guild.name)
                .replace(/{count}/g, interaction.guild.memberCount.toString());
            
            // Send test farewell message
            if (guildData.premium && guildData.farewell.imageEnabled && guildData.farewell.imageUrl) {
                // Premium feature: Farewell with image
                const farewellEmbed = createFarewellEmbed(interaction.member, farewellMessage, guildData.farewell.imageUrl);
                await farewellChannel.send({ embeds: [farewellEmbed] });
            } else {
                // Regular farewell message (no image)
                await farewellChannel.send({ content: farewellMessage });
            }
            
            await interaction.editReply({ 
                embeds: [createSuccessEmbed('Farewell message test sent successfully!')] 
            });
            
        } catch (error) {
            console.error('Error in farewell test command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while testing the farewell system.')] 
            });
        }
    },
};
