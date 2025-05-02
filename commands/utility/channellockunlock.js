const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('channel')
        .setDescription('Manage channel lock and unlock settings')
        .addSubcommand(subcommand =>
            subcommand
                .setName('lock')
                .setDescription('Lock a text channel to prevent message sending')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('The channel to lock (defaults to current channel)')
                        .setRequired(false)
                )
                .addStringOption(option =>
                    option
                        .setName('reason')
                        .setDescription('Reason for locking the channel')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('unlock')
                .setDescription('Unlock a text channel to allow message sending')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('The channel to unlock (defaults to current channel)')
                        .setRequired(false)
                )
                .addStringOption(option =>
                    option
                        .setName('reason')
                        .setDescription('Reason for unlocking the channel')
                        .setRequired(false)
                )
        ),
    async execute(interaction) {
        // Check user permissions
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
            return interaction.reply({ content: 'You need Manage Channels permission to use this command!', ephemeral: true });
        }

        const subcommand = interaction.options.getSubcommand();
        const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
        const reason = interaction.options.getString('reason') || 'No reason provided';

        // Validate channel type
        if (!targetChannel.isTextBased()) {
            return interaction.reply({ content: 'This command can only be used on text channels!', ephemeral: true });
        }

        // Check bot permissions
        const botPermissions = targetChannel.permissionsFor(interaction.client.user);
        if (!botPermissions.has(PermissionsBitField.Flags.ManageChannels)) {
            return interaction.reply({ content: `I need Manage Channels permission in ${targetChannel.name} to execute this command!`, ephemeral: true });
        }

        try {
            await interaction.deferReply({ ephemeral: true });
            const everyoneRole = interaction.guild.roles.everyone;
            const channelPerms = targetChannel.permissionsFor(everyoneRole);

            if (subcommand === 'lock') {
                // Check if channel is already locked
                console.log(`Checking lock state for ${targetChannel.name} in ${interaction.guild.name} by ${interaction.user.tag}`);
                if (!channelPerms.has(PermissionsBitField.Flags.SendMessages)) {
                    return interaction.editReply({ content: `${targetChannel.name} is already locked!` });
                }

                // Lock the channel with retry for rate limits
                console.log(`Locking ${targetChannel.name} in ${interaction.guild.name}`);
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        await targetChannel.permissionOverwrites.edit(everyoneRole, {
                            SendMessages: false
                        });
                        break;
                    } catch (editError) {
                        if (editError.code === 429) { // Rate limit error
                            retryCount++;
                            const retryAfter = editError.retryAfter || 1000;
                            console.log(`Rate limited in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw editError;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to lock channel after maximum retries');
                }

                // Create lock embed
                const embed = new EmbedBuilder()
                    .setTitle('🔒 Channel Locked')
                    .setDescription(`${targetChannel} has been locked by ${interaction.user.tag}.`)
                    .addFields(
                        { name: 'Reason', value: reason, inline: true },
                        { name: 'Moderator', value: interaction.user.tag, inline: true }
                    )
                    .setColor('#FF4500')
                    .setThumbnail(interaction.guild.iconURL())
                    .setFooter({ text: 'Sparky Boy Moderation' })
                    .setTimestamp();

                // Send embed to channel
                console.log(`Sending lock embed to ${targetChannel.name}`);
                await targetChannel.send({ embeds: [embed] });
                console.log(`Locked channel ${targetChannel.name} in ${interaction.guild.name} by ${interaction.user.tag}: ${reason}`);

                // Reply to moderator
                await interaction.editReply({ content: `Successfully locked ${targetChannel.name}!` });
            } else if (subcommand === 'unlock') {
                // Check if channel is already unlocked
                console.log(`Checking unlock state for ${targetChannel.name} in ${interaction.guild.name} by ${interaction.user.tag}`);
                if (channelPerms.has(PermissionsBitField.Flags.SendMessages)) {
                    return interaction.editReply({ content: `${targetChannel.name} is already unlocked!` });
                }

                // Unlock the channel with retry for rate limits
                console.log(`Unlocking ${targetChannel.name} in ${interaction.guild.name}`);
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        await targetChannel.permissionOverwrites.edit(everyoneRole, {
                            SendMessages: null // Reset to inherit from category or guild
                        });
                        break;
                    } catch (editError) {
                        if (editError.code === 429) { // Rate limit error
                            retryCount++;
                            const retryAfter = editError.retryAfter || 1000;
                            console.log(`Rate limited in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw editError;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to unlock channel after maximum retries');
                }

                // Create unlock embed
                const embed = new EmbedBuilder()
                    .setTitle('🔓 Channel Unlocked')
                    .setDescription(`${targetChannel} has been unlocked by ${interaction.user.tag}.`)
                    .addFields(
                        { name: 'Reason', value: reason, inline: true },
                        { name: 'Moderator', value: interaction.user.tag, inline: true }
                    )
                    .setColor('#FF4500')
                    .setThumbnail(interaction.guild.iconURL())
                    .setFooter({ text: 'Sparky Boy Moderation' })
                    .setTimestamp();

                // Send embed to channel
                console.log(`Sending unlock embed to ${targetChannel.name}`);
                await targetChannel.send({ embeds: [embed] });
                console.log(`Unlocked channel ${targetChannel.name} in ${interaction.guild.name} by ${interaction.user.tag}: ${reason}`);

                // Reply to moderator
                await interaction.editReply({ content: `Successfully unlocked ${targetChannel.name}!` });
            }
        } catch (error) {
            console.error(`Error executing /channel ${subcommand} in ${interaction.guild.name}: ${error.message}`);
            const errorMessage = `An error occurred while ${subcommand === 'lock' ? 'locking' : 'unlocking'} ${targetChannel.name}! Please try again later.`;

            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.editReply({ content: errorMessage });
                } else {
                    await interaction.reply({ content: errorMessage, ephemeral: true });
                }
            } catch (followUpError) {
                console.error(`Error sending error reply for /channel ${subcommand} in ${interaction.guild.name}: ${followUpError.message}`);
            }
        }
    },
};