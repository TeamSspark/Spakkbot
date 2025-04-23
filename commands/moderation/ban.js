const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a user from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to ban')
                .setRequired(true))
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('The reason for the ban')
                .setRequired(false))
        .addIntegerOption(option =>
            option
                .setName('days')
                .setDescription('Number of days of messages to delete (0-7)')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(7))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
    
    async execute(interaction) {
        await interaction.deferReply();
        
        try {
            const targetUser = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const days = interaction.options.getInteger('days') || 0;
            
            // Check if the bot can ban members
            if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('I don\'t have permission to ban members!')]
                });
            }
            
            // Get the target member
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            
            if (targetMember) {
                // Check if the target is bannable
                if (!targetMember.bannable) {
                    return interaction.editReply({ 
                        embeds: [createErrorEmbed(`I can't ban ${targetUser.tag}. They may have a higher role than me.`)]
                    });
                }
                
                // Check if the user is trying to ban themselves
                if (targetUser.id === interaction.user.id) {
                    return interaction.editReply({ 
                        embeds: [createErrorEmbed('You cannot ban yourself!')]
                    });
                }
                
                // Check if the target has a higher role
                if (targetMember.roles.highest.position >= interaction.member.roles.highest.position 
                    && interaction.user.id !== interaction.guild.ownerId) {
                    return interaction.editReply({ 
                        embeds: [createErrorEmbed(`You can't ban ${targetUser.tag} because they have a higher or equal role.`)]
                    });
                }
            }
            
            // Ban the user
            await interaction.guild.members.ban(targetUser, { 
                deleteMessageDays: days, 
                reason: `${interaction.user.tag}: ${reason}`
            });
            
            // Send success message
            const successEmbed = createSuccessEmbed(`Successfully banned ${targetUser.tag} from the server.`)
                .addFields({ name: 'Reason', value: reason })
                .setFooter({ text: `Banned by ${interaction.user.tag}` });
            
            await interaction.editReply({ embeds: [successEmbed] });
            
        } catch (error) {
            console.error('Error in ban command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while banning the user.')]
            });
        }
    },
};
