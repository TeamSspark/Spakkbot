const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');
const warnSchema = require('../../schemas/warn');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Manage user warnings')
        .addSubcommand(subcommand =>
            subcommand
                .setName('add')
                .setDescription('Warn a user in the server')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('The user to warn')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('reason')
                        .setDescription('Reason for warning')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('clear')
                .setDescription('Clear all warnings for a user')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('The user to clear warnings for')
                        .setRequired(true)
                )
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return interaction.reply({ content: 'You need Moderate Members permission to use this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const subcommand = interaction.options.getSubcommand();

            if (subcommand === 'add') {
                const user = interaction.options.getUser('user');
                const reason = interaction.options.getString('reason');
                const member = await interaction.guild.members.fetch(user.id);

                let warnData = await warnSchema.findOne({ guildID: interaction.guild.id, userID: user.id });
                if (!warnData) {
                    warnData = new warnSchema({
                        guildID: interaction.guild.id,
                        userID: user.id,
                        warnings: []
                    });
                }

                warnData.warnings.push({
                    reason,
                    moderatorID: interaction.user.id,
                    timestamp: new Date()
                });

                await warnData.save();

                const embed = new EmbedBuilder()
                    .setTitle('⚠️ User Warned')
                    .setDescription(`${user.tag} has been warned.`)
                    .addFields(
                        { name: 'Reason', value: reason, inline: true },
                        { name: 'Moderator', value: interaction.user.tag, inline: true },
                        { name: 'Total Warnings', value: warnData.warnings.length.toString(), inline: true }
                    )
                    .setColor('#FF4500')
                    .setTimestamp();

                console.log(`Warned user ${user.tag} in ${interaction.guild.name} by ${interaction.user.tag}: ${reason}`);
                await interaction.editReply({ embeds: [embed] });

                try {
                    await user.send({
                        embeds: [new EmbedBuilder()
                            .setTitle('⚠️ You Have Been Warned')
                            .setDescription(`You were warned in **${interaction.guild.name}**.`)
                            .addFields(
                                { name: 'Reason', value: reason, inline: true },
                                { name: 'Total Warnings', value: warnData.warnings.length.toString(), inline: true }
                            )
                            .setColor('#FF4500')
                            .setTimestamp()
                        ]
                    });
                } catch (dmError) {
                    console.log(`Could not DM warning to ${user.tag}: ${dmError.message}`);
                }
            } else if (subcommand === 'clear') {
                const user = interaction.options.getUser('user');
                const warnData = await warnSchema.findOneAndDelete({ guildID: interaction.guild.id, userID: user.id });

                if (!warnData) {
                    return interaction.editReply({ content: `${user.tag} has no warnings to clear.`, ephemeral: true });
                }

                const embed = new EmbedBuilder()
                    .setTitle('🧹 Warnings Cleared')
                    .setDescription(`All warnings for ${user.tag} have been cleared.`)
                    .addFields(
                        { name: 'Moderator', value: interaction.user.tag, inline: true }
                    )
                    .setColor('#FF4500')
                    .setTimestamp();

                console.log(`Cleared warnings for user ${user.tag} in ${interaction.guild.name} by ${interaction.user.tag}`);
                await interaction.editReply({ embeds: [embed] });
            }
        } catch (error) {
            console.error(`Error executing /warn ${subcommand} in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while managing warnings!', ephemeral: true });
        }
    },
};