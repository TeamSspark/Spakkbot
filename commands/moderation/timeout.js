const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeout a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to timeout')
                .setRequired(true))
        .addIntegerOption(option =>
            option
                .setName('duration')
                .setDescription('The duration of the timeout (in minutes)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(10080)) // Max 7 days (10080 minutes)
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('The reason for the timeout')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
    
    async execute(interaction) {
        await interaction.deferReply();
        
        try {
            const targetUser = interaction.options.getUser('user');
            const duration = interaction.options.getInteger('duration');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            
            // Check if the bot can moderate members
            if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('I don\'t have permission to timeout members!')]
                });
            }
            
            // Get the target member
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            
            if (!targetMember) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`${targetUser.tag} is not in this server.`)]
                });
            }
            
            // Check if the target can be timed out
            if (!targetMember.moderatable) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`I can't timeout ${targetUser.tag}. They may have a higher role than me.`)]
                });
            }
            
            // Check if the user is trying to timeout themselves
            if (targetUser.id === interaction.user.id) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed('You cannot timeout yourself!')]
                });
            }
            
            // Check if the target has a higher role
            if (targetMember.roles.highest.position >= interaction.member.roles.highest.position 
                && interaction.user.id !== interaction.guild.ownerId) {
                return interaction.editReply({ 
                    embeds: [createErrorEmbed(`You can't timeout ${targetUser.tag} because they have a higher or equal role.`)]
                });
            }
            
            // Convert minutes to milliseconds
            const timeoutDuration = duration * 60 * 1000;
            
            // Apply timeout
            await targetMember.timeout(timeoutDuration, `${interaction.user.tag}: ${reason}`);
            
            // Calculate timeout end time for the message
            const endTimeStamp = Math.floor((Date.now() + timeoutDuration) / 1000);
            
            // Send success message
            const successEmbed = createSuccessEmbed(`Successfully timed out ${targetUser.tag}.`)
                .addFields(
                    { name: 'Duration', value: `${duration} minutes (until <t:${endTimeStamp}:R>)` },
                    { name: 'Reason', value: reason }
                )
                .setFooter({ text: `Timed out by ${interaction.user.tag}` });
            
            await interaction.editReply({ embeds: [successEmbed] });
            
        } catch (error) {
            console.error('Error in timeout command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while timing out the user.')]
            });
        }
    },
};
