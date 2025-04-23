const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a user from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to kick')
                .setRequired(true))
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('The reason for the kick')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
    
    async execute(interaction) {
        await interaction.deferReply();
        
        try {
            const targetUser = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            
            // Check if the bot can kick members
            if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.KickMembers)) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('I don\'t have permission to kick members!')]
                });
            }
            
            // Get the target member
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            
            if (!targetMember) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`${targetUser.tag} is not in this server.`)]
                });
            }
            
            // Check if the target is kickable
            if (!targetMember.kickable) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`I can't kick ${targetUser.tag}. They may have a higher role than me.`)]
                });
            }
            
            // Check if the user is trying to kick themselves
            if (targetUser.id === interaction.user.id) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('You cannot kick yourself!')]
                });
            }
            
            // Check if the target has a higher role
            if (targetMember.roles.highest.position >= interaction.member.roles.highest.position 
                && interaction.user.id !== interaction.guild.ownerId) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`You can't kick ${targetUser.tag} because they have a higher or equal role.`)]
                });
            }
            
            // Kick the user
            await targetMember.kick(`${interaction.user.tag}: ${reason}`);
            
            // Send success message
            const successEmbed = createSuccessEmbed(`Successfully kicked ${targetUser.tag} from the server.`)
                .addFields({ name: 'Reason', value: reason })
                .setFooter({ text: `Kicked by ${interaction.user.tag}` });
            
            await interaction.editReply({ embeds: [successEmbed] });
            
        } catch (error) {
            console.error('Error in kick command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while kicking the user.')]
            });
        }
    },
};
