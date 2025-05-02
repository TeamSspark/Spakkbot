const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');
const boostingSchema = require('../../schemas/boosting');
const premiumSchema = require('../../schemas/premium');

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
                        .setDescription('Image URL for boost announcements')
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

        try {
            await interaction.deferReply({ ephemeral: true });
            let boostingData = await boostingSchema.findOne({ guildID: interaction.guild.id });

            if (subcommand === 'toggle') {
                const status = interaction.options.getString('status');
                const isEnabled = status === 'On';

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
                return interaction.followUp({ content: `Boost announcements are now ${isEnabled ? '🔓 Enabled' : '🔒 Disabled'}!`, ephemeral: true });
            }

            if (subcommand === 'setup') {
                const channel = interaction.options.getChannel('channel');
                const description = interaction.options.getString('description');

                if (!channel.isTextBased()) {
                    return interaction.followUp({ content: 'Please select a text-based channel!', ephemeral: true });
                }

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
                return interaction.followUp({ content: `Boost announcements set up for ${channel} with description: "${description}"`, ephemeral: true });
            }

            if (subcommand === 'image') {
                const imageURL = interaction.options.getString('url');

                // Check for premium
                const premiumData = await premiumSchema.findOne({ guildID: interaction.guild.id });
                if (!premiumData || !premiumData.isActive) {
                    return interaction.followUp({ content: 'This feature requires a premium subscription! Use `/premium redeem` to activate.', ephemeral: true });
                }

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
                return interaction.followUp({ content: `Boost announcement image set to: ${imageURL}`, ephemeral: true });
            }

            if (subcommand === 'test') {
                if (!boostingData || !boostingData.enabled || !boostingData.channelID) {
                    return interaction.followUp({ content: 'Boost announcements are not enabled or no channel is set! Use `/boosting setup` and `/boosting toggle status:On` first.', ephemeral: true });
                }

                const channel = interaction.guild.channels.cache.get(boostingData.channelID);
                if (!channel) {
                    return interaction.followUp({ content: `The configured channel (ID: ${boostingData.channelID}) was not found! Please set a new channel with \`/boosting setup\`.`, ephemeral: true });
                }

                const premiumData = await premiumSchema.findOne({ guildID: interaction.guild.id });
                const isPremium = premiumData && premiumData.isActive;

                const embed = new EmbedBuilder()
                    .setTitle('🚀 Test Server Boost!')
                    .setDescription(
                        `${interaction.user.tag} just boosted the server! 🎉 (This is a test)\n` +
                        (boostingData.description || 'Thank you for supporting our community!')
                    )
                    .setColor('#FF69B4')
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .setTimestamp();

                if (isPremium && boostingData.imageURL) {
                    embed.setImage(boostingData.imageURL);
                }

                await channel.send({ embeds: [embed] });
                return interaction.followUp({ content: `Test boost announcement sent to ${channel}!`, ephemeral: true });
            }
        } catch (error) {
            console.error(`Error executing /boosting ${subcommand} in ${interaction.guild.name}: ${error.message}`);
            return interaction.followUp({ content: 'An error occurred while executing this command!', ephemeral: true });
        }
    },
};