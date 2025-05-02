const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tempban')
        .setDescription('Temporarily ban a user from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to tempban')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName('duration')
                .setDescription('Duration in days (1-365)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(365)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for tempban')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return interaction.reply({ content: 'You need Ban Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const user = interaction.options.getUser('user');
            const duration = interaction.options.getInteger('duration');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id);

            await member.ban({ reason });
            setTimeout(async () => {
                try {
                    await interaction.guild.members.unban(user.id, 'Tempban duration expired');
                } catch (error) {
                    console.error(`Error unbanning user ${user.tag} after tempban in ${interaction.guild.name}: ${error.message}`);
                }
            }, duration * 24 * 60 * 60 * 1000);

            const embed = new EmbedBuilder()
                .setTitle('🔨 User Temporarily Banned')
                .setDescription(`${user.tag} has been banned for ${duration} day(s).`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Tempbanned user ${user.tag} for ${duration} days in ${interaction.guild.name} by ${interaction.user.tag}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /tempban in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while tempbanning the user!', ephemeral: true });
        }
    },
};