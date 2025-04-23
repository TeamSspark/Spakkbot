const { SlashCommandBuilder } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { ownerIDs } = require('../../config');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'premium',
    data: new SlashCommandBuilder()
        .setName('premium-add')
        .setDescription('Add premium status to a server (Bot Owner Only)')
        .addStringOption(option =>
            option
                .setName('guild-id')
                .setDescription('The ID of the guild to add premium to')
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
            
            let guildData = await Guild.findOne({ guildId: guildId });
            
            // If guild not in database, create it
            if (!guildData) {
                guildData = new Guild({
                    guildId: guildId,
                    premium: true,
                    welcome: {
                        enabled: false,
                        channelId: null,
                        message: 'Welcome {user} to {server}! You are member #{count}.',
                        dmEnabled: false,
                        dmMessage: 'Welcome to {server}! We hope you enjoy your stay!',
                        imageEnabled: false,
                        imageUrl: null
                    },
                    farewell: {
                        enabled: false,
                        channelId: null,
                        message: 'Goodbye {user}! We will miss you!',
                        imageEnabled: false,
                        imageUrl: null
                    }
                });
            } else {
                // Update premium status
                guildData.premium = true;
            }
            
            await guildData.save();
            
            await interaction.editReply({ 
                embeds: [createSuccessEmbed(`Premium status has been added to guild: ${guild.name} (${guildId})`)]
            });
            
        } catch (error) {
            console.error('Error in premium-add command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while adding premium status.')]
            });
        }
    },
};
