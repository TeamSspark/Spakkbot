const { SlashCommandBuilder } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { ownerIDs } = require('../../config');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'premium',
    data: new SlashCommandBuilder()
        .setName('premium-remove')
        .setDescription('Remove premium status from a server (Bot Owner Only)')
        .addStringOption(option =>
            option
                .setName('guild-id')
                .setDescription('The ID of the guild to remove premium from')
                .setRequired(true)),
    
    async execute(interaction) {
        // Check if user is a bot owner
        if (!ownerIDs.includes(interaction.user.id)) {
            return interaction.reply({ 
                embeds: [createErrorEmbed('Only bot owners can use this command.')],
                ephemeral: true
            });
        }
        
        await interaction.deferReply({ ephemeral: true });
        
        try {
            const guildId = interaction.options.getString('guild-id');
            
            // Check if the guild exists in the bot's cache
            const guild = interaction.client.guilds.cache.get(guildId);
            
            if (!guild) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('Guild not found. Make sure the ID is correct and the bot is in that server.')]
                });
            }
            
            const guildData = await Guild.findOne({ guildId: guildId });
            
            if (!guildData) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('Guild not found in database.')]
                });
            }
            
            // Update premium status
            guildData.premium = false;
            
            // Disable premium features
            if (guildData.welcome.imageEnabled) {
                guildData.welcome.imageEnabled = false;
            }
            
            if (guildData.farewell.imageEnabled) {
                guildData.farewell.imageEnabled = false;
            }
            
            await guildData.save();
            
            await interaction.editReply({ 
                embeds: [createSuccessEmbed(`Premium status has been removed from guild: ${guild.name} (${guildId})`)]
            });
            
        } catch (error) {
            console.error('Error in premium-remove command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while removing premium status.')]
            });
        }
    },
};
