const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete multiple messages at once')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of messages to delete (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100))
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('Delete messages only from this user')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    
    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        
        try {
            const amount = interaction.options.getInteger('amount');
            const targetUser = interaction.options.getUser('user');
            
            // Check if the bot can delete messages
            if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageMessages)) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('I don\'t have permission to delete messages!')]
                });
            }
            
            // Get messages from the channel
            const messages = await interaction.channel.messages.fetch({ limit: 100 });
            
            // Filter messages if a user is specified
            let messagesToDelete = [...messages.values()].slice(0, amount);
            
            if (targetUser) {
                messagesToDelete = [...messages.values()]
                    .filter(message => message.author.id === targetUser.id)
                    .slice(0, amount);
            }
            
            // Check if there are messages to delete
            if (messagesToDelete.length === 0) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('No messages found to delete.')]
                });
            }
            
            // Check for messages older than 14 days (Discord API limitation)
            const twoWeeksAgo = Date.now() - (14 * 24 * 60 * 60 * 1000);
            const recentMessages = messagesToDelete.filter(message => message.createdTimestamp > twoWeeksAgo);
            
            if (recentMessages.length < messagesToDelete.length) {
                const oldMessages = messagesToDelete.length - recentMessages.length;
                
                if (recentMessages.length === 0) {
                    return interaction.editReply({ 
                        embeds: [createErrorEmbed(`All ${oldMessages} messages are older than 14 days and cannot be bulk deleted.`)]
                    });
                }
                
                await interaction.editReply({ 
                    embeds: [createErrorEmbed(`${oldMessages} message(s) are older than 14 days and will be skipped.`)]
                });
            }
            
            // Delete messages
            let deletedCount = 0;
            
            if (recentMessages.length > 1) {
                // Bulk delete for 2+ messages (more efficient)
                const bulkDeleted = await interaction.channel.bulkDelete(recentMessages, true);
                deletedCount = bulkDeleted.size;
            } else if (recentMessages.length === 1) {
                // Single message delete
                await recentMessages[0].delete();
                deletedCount = 1;
            }
            
            // Send success message
            const successMessage = targetUser 
                ? `Successfully deleted ${deletedCount} message(s) from ${targetUser.tag}.`
                : `Successfully deleted ${deletedCount} message(s).`;
            
            await interaction.editReply({ 
                embeds: [createSuccessEmbed(successMessage)]
            });
            
        } catch (error) {
            console.error('Error in purge command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while deleting messages.')]
            });
        }
    },
};
