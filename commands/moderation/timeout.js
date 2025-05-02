const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeout a user in the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to timeout')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName('duration')
                .setDescription('Duration in minutes (1-40320)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(40320) // 28 days
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for timeout')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return interaction.reply({ content: 'You need Moderate Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const user = interaction.options.getUser('user');
            const duration = interaction.options.getInteger('duration');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id);

            await member.timeout(duration * 60 * 1000, reason);
            const embed = new EmbedBuilder()
                .setTitle('⏳ User Timed Out')
                .setDescription(`${user.tag} has been timed out for ${duration} minute(s).`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Timed out user ${user.tag} for ${duration} minutes in ${interaction.guild.name} by ${interaction.user.tag}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /timeout in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while timing out the user!', ephemeral: true });
        }
    },
};