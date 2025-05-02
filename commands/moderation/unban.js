const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Unban a user from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to unban')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for unbanning')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return interaction.reply({ content: 'You need Ban Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';

            await interaction.guild.members.unban(user.id, reason);
            const embed = new EmbedBuilder()
                .setTitle('🚪 User Unbanned')
                .setDescription(`${user.tag} has been unbanned from the server.`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Unbanned user ${user.tag} in ${interaction.guild.name} by ${interaction.user.tag}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /unban in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while unbanning the user!', ephemeral: true });
        }
    },
};