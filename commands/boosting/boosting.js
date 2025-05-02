const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');
const boostingSchema = require('../../schemas/boosting');
const premiumSchema = require('../../schemas/premium');
const axios = require('axios');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boosting')
        .setDescription('Manage server boost announcements')
        .addSubcommand(subcommand =>
            subcommand
                .setName('toggle')
                .setDescription('Enable or disable boost announcements')
                .addStringOption(option =>
                    option
                        .setName('status')
                        .setDescription('Turn boost announcements on or off')
                        .setRequired(true)
                        .addChoices(
                            { name: '🔓 On', value: 'On' },
                            { name: '🔒 Off', value: 'Off' }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Set up boost announcement channel and description')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('Channel for boost announcements')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('description')
                        .setDescription('Custom message for boost announcements')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('image')
                .setDescription('Set a custom image for boost announcements (Premium only)')
                .addStringOption(option =>
                    option
                        .setName('url')
                        .setDescription('Image URL for boost announcements (any image type)')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('test')
                .setDescription('Send a test boost announcement to the configured channel')
        ),
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        // Check for administrator permissions
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return interaction.reply({ content: 'You need Administrator permissions to use this command!', ephemeral: true });
        }

        // Check bot permissions
        const botPermissions = interaction.channel.permissionsFor(interaction.client.user);
        if (!botPermissions.has([PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
            return interaction.reply({ content: 'I need Send Messages and Embed Links permissions to execute this command!', ephemeral: true });
        }

        try {
            await interaction.deferReply({ ephemeral: true });
            let boostingData = await boostingSchema.findOne({ guildID: interaction.guild.id });

            if (subcommand === 'toggle') {
                const status = interaction.options.getString('status');
                const isEnabled = status === 'On';

                console.log(`Toggling boost announcements to ${isEnabled ? 'On' : 'Off'} in ${interaction.guild.name} by ${interaction.user.tag}`);

                // Update or create boosting data with retry
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        if (!boostingData) {
                            boostingData = new boostingSchema({
                                guildID: interaction.guild.id,
                                enabled: isEnabled,
                                channelID: null,
                                description: null,
                                imageURL: null
                            });
                        } else {
                            boostingData.enabled = isEnabled;
                        }
                        await boostingData.save();
                        break;
                    } catch (error) {
                        if (error.code === 429) {
                            retryCount++;
                            const retryAfter = error.retryAfter || 1000;
                            console.log(`Rate limited toggling boost in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw error;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to toggle boost announcements after maximum retries');
                }

                console.log(`Boost announcements ${isEnabled ? 'enabled' : 'disabled'} in ${interaction.guild.name}`);
                await interaction.editReply({ content: `Boost announcements are now ${isEnabled ? '🔓 Enabled' : '🔒 Disabled'}!` });
            } else if (subcommand === 'setup') {
                const channel = interaction.options.getChannel('channel');
                const description = interaction.options.getString('description');

                if (!channel.isTextBased()) {
                    return interaction.editReply({ content: 'Please select a text-based channel!', ephemeral: true });
                }

                // Check bot permissions in the target channel
                const channelPerms = channel.permissionsFor(interaction.client.user);
                if (!channelPerms.has([PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
                    return interaction.editReply({ content: `I need Send Messages and Embed Links permissions in ${channel.name}!`, ephemeral: true });
                }

                console.log(`Setting up boost announcements for ${channel.name} in ${interaction.guild.name} by ${interaction.user.tag}`);

                // Update or create boosting data with retry
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        if (!boostingData) {
                            boostingData = new boostingSchema({
                                guildID: interaction.guild.id,
                                enabled: false,
                                channelID: channel.id,
                                description: description,
                                imageURL: null
                            });
                        } else {
                            boostingData.channelID = channel.id;
                            boostingData.description = description;
                        }
                        await boostingData.save();
                        break;
                    } catch (error) {
                        if (error.code === 429) {
                            retryCount++;
                            const retryAfter = error.retryAfter || 1000;
                            console.log(`Rate limited setting up boost in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw error;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to set up boost announcements after maximum retries');
                }

                console.log(`Boost announcements set up for ${channel.name} in ${interaction.guild.name} with description: "${description}"`);
                await interaction.editReply({ content: `Boost announcements set up for ${channel} with description: "${description}"` });
            } else if (subcommand === 'image') {
                const imageURL = interaction.options.getString('url');

                // Check for premium
                const premiumData = await premiumSchema.findOne({ guildID: interaction.guild.id });
                if (!premiumData || !premiumData.isActive) {
                    return interaction.editReply({ content: 'This feature requires a premium subscription! Use `/premium redeem` to activate.', ephemeral: true });
                }

                // Validate image URL
                if (!imageURL.startsWith('http') && !imageURL.startsWith('https')) {
                    return interaction.editReply({ content: 'Please provide a valid image URL starting with http or https!', ephemeral: true });
                }

                // Check if URL is accessible
                console.log(`Validating image URL ${imageURL} in ${interaction.guild.name} by ${interaction.user.tag}`);
                try {
                    await axios.head(imageURL);
                } catch (error) {
                    console.error(`Invalid or inaccessible image URL ${imageURL}: ${error.message}`);
                    return interaction.editReply({ content: 'The provided URL is inaccessible or invalid! Please ensure it points to a valid image.', ephemeral: true });
                }

                console.log(`Setting boost announcement image to ${imageURL} in ${interaction.guild.name} by ${interaction.user.tag}`);

                // Update or create boosting data with retry
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        if (!boostingData) {
                            boostingData = new boostingSchema({
                                guildID: interaction.guild.id,
                                enabled: false,
                                channelID: null,
                                description: null,
                                imageURL: imageURL
                            });
                        } else {
                            boostingData.imageURL = imageURL;
                        }
                        await boostingData.save();
                        break;
                    } catch (error) {
                        if (error.code === 429) {
                            retryCount++;
                            const retryAfter = error.retryAfter || 1000;
                            console.log(`Rate limited setting boost image in ${interaction.guild.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw error;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to set boost announcement image after maximum retries');
                }

                console.log(`Boost announcement image set to ${imageURL} in ${interaction.guild.name}`);
                await interaction.editReply({ content: `Boost announcement image set to: ${imageURL}` });
            } else if (subcommand === 'test') {
                if (!boostingData || !boostingData.enabled || !boostingData.channelID) {
                    return interaction.editReply({ content: 'Boost announcements are not enabled or no channel is set! Use `/boosting setup` and `/boosting toggle status:On` first.', ephemeral: true });
                }

                const channel = interaction.guild.channels.cache.get(boostingData.channelID);
                if (!channel) {
                    return interaction.editReply({ content: `The configured channel (ID: ${boostingData.channelID}) was not found! Please set a new channel with \`/boosting setup\`.`, ephemeral: true });
                }

                // Check bot permissions in the channel
                const channelPerms = channel.permissionsFor(interaction.client.user);
                if (!channelPerms.has([PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
                    return interaction.editReply({ content: `I need Send Messages and Embed Links permissions in ${channel.name}!`, ephemeral: true });
                }

                const premiumData = await premiumSchema.findOne({ guildID: interaction.guild.id });
                const isPremium = premiumData && premiumData.isActive;

                console.log(`Sending test boost announcement to ${channel.name} in ${interaction.guild.name} by ${interaction.user.tag}`);

                // Create test boost embed
                const embed = new EmbedBuilder()
                    .setTitle('🚀 Test Server Boost!')
                    .setDescription(
                        `**${interaction.user.tag}** just boosted the server! 🎉 *(This is a test)*\n\n` +
                        (boostingData.description || 'Thank you for supporting our community! 💖')
                    )
                    .setColor('#FF69B4')
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .setFooter({ text: 'Sparky Boy Boosting' })
                    .setTimestamp();

                if (isPremium && boostingData.imageURL) {
                    embed.setImage(boostingData.imageURL);
                }

                // Send embed with retry for rate limits
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
                        await channel.send({ embeds: [embed] });
                        break;
                    } catch (error) {
                        if (error.code === 429) {
                            retryCount++;
                            const retryAfter = error.retryAfter || 1000;
                            console.log(`Rate limited sending test boost to ${channel.name}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw error;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to send test boost announcement after maximum retries');
                }

                console.log(`Test boost announcement sent to ${channel.name} in ${interaction.guild.name}`);
                await interaction.editReply({ content: `Test boost announcement sent to ${channel}!` });
            }
        } catch (error) {
            console.error(`Error executing /boosting ${subcommand} in ${interaction.guild.name}: ${error.message}`);
            const errorMessage = 'An error occurred while executing this command! Please try again later.';

            try {
                await interaction.editReply({ content: errorMessage });
            } catch (followUpError) {
                console.error(`Error sending error reply for /boosting ${subcommand} in ${interaction.guild.name}: ${followUpError.message}`);
            }
        }
    },
};