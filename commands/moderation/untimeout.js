const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('untimeout')
        .setDescription('Remove timeout from a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to untimeout')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for removing timeout')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return interaction.reply({ content: 'You need Moderate Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id);

            await member.timeout(null, reason);
            const embed = new EmbedBuilder()
                .setTitle('✅ Timeout Removed')
                .setDescription(`${user.tag}'s timeout has been removed.`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Removed timeout for user ${user.tag} in ${interaction.guild.name} by ${interaction.user.tag}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /untimeout in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while removing the timeout!', ephemeral: true });
        }
    },
};