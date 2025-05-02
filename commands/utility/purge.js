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
        // Check user permissions
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            return interaction.reply({ content: 'You need Manage Messages permission to use this command!', ephemeral: true });
        }

        // Check bot permissions
        const botPermissions = interaction.channel.permissionsFor(interaction.client.user);
        if (!botPermissions.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ManageMessages])) {
            return interaction.reply({ content: 'I need View Channel and Manage Messages permissions to execute this command!', ephemeral: true });
        }

        // Validate channel type
        if (!interaction.channel.isTextBased()) {
            return interaction.reply({ content: 'This command can only be used in text channels!', ephemeral: true });
        }

        try {
            // Defer reply to avoid timeout
            await interaction.deferReply({ ephemeral: true });
            const amount = interaction.options.getInteger('amount');
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';

            // Fetch messages
            console.log(`Fetching ${amount} messages in ${interaction.guild.name} for /purge by ${interaction.user.tag}`);
            let messages;
            try {
                messages = await interaction.channel.messages.fetch({ limit: amount });
            } catch (fetchError) {
                console.error(`Error fetching messages in ${interaction.guild.name}: ${fetchError.message}`);
                throw new Error('Failed to fetch messages');
            }

            // Filter messages
            if (user) {
                messages = messages.filter(msg => msg.author.id === user.id);
            }

            // Filter messages newer than 14 days (Discord API limitation)
            const now = Date.now();
            const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;
            const filteredMessages = messages.filter(msg => msg.createdTimestamp > twoWeeksAgo);

            if (filteredMessages.size === 0) {
                console.log(`No purgeable messages found in ${interaction.guild.name} for /purge by ${interaction.user.tag}`);
                return interaction.editReply({ content: user ? `No messages from ${user.tag} found within the last 14 days.` : 'No messages found within the last 14 days.' });
            }

            // Attempt to delete messages with retry for rate limits
            let deleted;
            const maxRetries = 3;
            let retryCount = 0;

            while (retryCount < maxRetries) {
                try {
                    deleted = await interaction.channel.bulkDelete(filteredMessages, true);
                    break;
                } catch (deleteError) {
                    if (deleteError.code === 429) { // Rate limit error
                        retryCount++;
                        const retryAfter = deleteError.retryAfter || 1000;
                        console.log(`Rate limited in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                        await new Promise(resolve => setTimeout(resolve, retryAfter));
                    } else {
                        console.error(`Error deleting messages in ${interaction.guild.name}: ${deleteError.message}`);
                        throw new Error('Failed to delete messages');
                    }
                }
            }

            if (!deleted) {
                throw new Error('Failed to delete messages after maximum retries');
            }

            // Create success embed
            const embed = new EmbedBuilder()
                .setTitle('🧹 Messages Purged')
                .setDescription(`Deleted ${deleted.size} message(s) from ${user ? `${user.tag}` : 'this channel'}.`)
                .addFields(
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true }
                )
                .setColor('#FF4500')
                .setTimestamp();

            // Log success
            console.log(`Purged ${deleted.size} messages${user ? ` from ${user.tag}` : ''} in ${interaction.guild.name} by ${interaction.user.tag}: ${reason}`);

            // Send reply
            try {
                await interaction.editReply({ embeds: [embed], content: null });
            } catch (replyError) {
                console.error(`Error sending purge reply in ${interaction.guild.name}: ${replyError.message}`);
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({ content: 'Messages purged, but failed to update reply!', ephemeral: true });
                } else {
                    await interaction.reply({ content: 'Messages purged, but failed to send reply!', ephemeral: true });
                }
            }
        } catch (error) {
            console.error(`Error executing /purge in ${interaction.guild.name}: ${error.message}`);
            const errorMessage = 'An error occurred while purging messages! Please try again later.';

            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.editReply({ content: errorMessage, embeds: [] });
                } else {
                    await interaction.reply({ content: errorMessage, ephemeral: true });
                }
            } catch (followUpError) {
                console.error(`Error sending error reply for /purge in ${interaction.guild.name}: ${followUpError.message}`);
            }
        }
    },
};