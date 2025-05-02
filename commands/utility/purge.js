const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete a specified number of messages')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of messages to delete (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)
        )
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('Delete messages from a specific user')
                .setRequired(false)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for purging messages')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            return interaction.reply({ content: 'You need Manage Messages permission to use this command!', ephemeral: true });
        }

        if (!interaction.channel.isTextBased()) {
            return interaction.reply({ content: 'This command can only be used in text channels!', ephemeral: true });
        }

        try {
            await interaction.deferReply();
            const amount = interaction.options.getInteger('amount');
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';

            let messages = await interaction.channel.messages.fetch({ limit: amount });
            if (user) {
                messages = messages.filter(msg => msg.author.id === user.id);
            }

            // Filter out messages older than 14 days (Discord API limitation)
            const now = Date.now();
            const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;
            const filteredMessages = messages.filter(msg => msg.createdTimestamp > twoWeeksAgo);

            if (filteredMessages.size === 0) {
                return interaction.editReply({ content: user ? `No messages from ${user.tag} found within the last 14 days.` : 'No messages found within the last 14 days.', ephemeral: true });
            }

            const deleted = await interaction.channel.bulkDelete(filteredMessages, true);
            const embed = new EmbedBuilder()
                .setTitle('🧹 Messages Purged')
                .setDescription(`Deleted ${deleted.size} message(s) from ${user ? `${user.tag}` : 'this channel'}.`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            console.log(`Purged ${deleted.size} messages${user ? ` from ${user.tag}` : ''} in ${interaction.guild.name} by ${interaction.user.tag}: ${reason}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /purge in ${interaction.guild.name}: ${error.message}`);
            await interaction.editReply({ content: 'An error occurred while purging messages!', ephemeral: true });
        }
    },
};