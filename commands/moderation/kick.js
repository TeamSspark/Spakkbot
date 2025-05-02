const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a user from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to kick')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for kicking')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
            return interaction.reply({ content: 'You need Kick Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id);

            await member.kick(reason);
            const embed = new EmbedBuilder()
                .setTitle('🥾 User Kicked')
                .setDescription(`${user.tag} has been kicked from the server.`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Kicked user ${user.tag} in ${interaction.guild.name} by ${interaction.user.tag}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /kick in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while kicking the user!', ephemeral: true });
        }
    },
};