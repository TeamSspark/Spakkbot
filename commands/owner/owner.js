const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const premiumSchema = require('../../schemas/premium');
const creditSchema = require('../../schemas/credits');
const axios = require('axios');
const { premiumWebhookURL, owners } = require('../../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('owner')
        .setDescription('Bot owner commands')
        .addSubcommand(subcommand =>
            subcommand
                .setName('premium-grant')
                .setDescription('Grant premium to a server')
                .addStringOption(option =>
                    option
                        .setName('serverid')
                        .setDescription('Server ID to grant premium')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('duration')
                        .setDescription('Duration (e.g., 7d, 1h, permanent)')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('premium-remove')
                .setDescription('Remove premium from a server')
                .addStringOption(option =>
                    option
                        .setName('serverid')
                        .setDescription('Server ID to remove premium')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('credit-add')
                .setDescription('Add credits to a user')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to add credits to')
                        .setRequired(true)
                )
                .addIntegerOption(option =>
                    option
                        .setName('amount')
                        .setDescription('Amount of credits to add')
                        .setRequired(true)
                        .setMinValue(1)
                )
        ),
    async execute(interaction) {
        if (!owners.includes(interaction.user.id)) {
            return interaction.reply({ content: 'This command is restricted to bot owners!', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        const subcommand = interaction.options.getSubcommand();

        // Helper function to send webhook notification
        async function sendWebhookNotification(embed) {
            if (!premiumWebhookURL) return;
            try {
                await axios.post(premiumWebhookURL, { embeds: [embed.toJSON()] });
            } catch (error) {
                console.error(`Error sending webhook notification: ${error.message}`);
            }
        }

        // Helper function to send DM
        async function sendDMToUser(userID, embed) {
            try {
                const user = await interaction.client.users.fetch(userID);
                await user.send({ embeds: [embed] });
            } catch (error) {
                console.error(`Failed to send DM to user ${userID}: ${error.message}`);
            }
        }

        if (subcommand === 'premium-grant') {
            const serverID = interaction.options.getString('serverid');
            const durationInput = interaction.options.getString('duration').toLowerCase();

            // Validate serverID
            let guild;
            try {
                guild = await interaction.client.guilds.fetch(serverID);
            } catch (error) {
                return interaction.editReply({ content: 'Invalid server ID provided!' });
            }

            // Parse duration
            let expiresAt = null;
            if (durationInput !== 'permanent') {
                const match = durationInput.match(/^(\d+)([smhd])$/);
                if (!match) {
                    return interaction.editReply({ content: 'Invalid duration format! Use e.g., 1s, 1h, 1d, or permanent.' });
                }
                const amount = parseInt(match[1]);
                const unit = match[2];
                const now = new Date();
                if (unit === 's') expiresAt = new Date(now.getTime() + amount * 1000);
                else if (unit === 'm') expiresAt = new Date(now.getTime() + amount * 30 * 24 * 60 * 60 * 1000);
                else if (unit === 'd') expiresAt = new Date(now.getTime() + amount * 24 * 60 * 60 * 1000);
                else if (unit === 'h') expiresAt = new Date(now.getTime() + amount * 60 * 60 * 1000);
            }

            // Grant premium
            await premiumSchema.updateOne(
                { guildID: serverID },
                {
                    guildID: serverID,
                    isActive: true,
                    grantedBy: interaction.user.id,
                    redeemedBy: null,
                    expiresAt
                },
                { upsert: true }
            );

            // Send DM to server owner and executor
            const ownerEmbed = new EmbedBuilder()
                .setTitle('🎉 Premium Activated')
                .setDescription(
                    `Your server **${guild.name}** has been granted ${durationInput === 'permanent' ? 'permanent' : durationInput} premium status!\n` +
                    `**Granted By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `${expiresAt ? `**Expires**: <t:${Math.floor(expiresAt.getTime() / 1000)}:F>` : ''}`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await sendDMToUser(guild.ownerId, ownerEmbed);
            if (guild.ownerId !== interaction.user.id) {
                await sendDMToUser(interaction.user.id, ownerEmbed);
            }

            // Send webhook notification
            const webhookEmbed = new EmbedBuilder()
                .setTitle('✅ Premium Granted')
                .setDescription(
                    `**Server**: ${guild.name} (${serverID})\n` +
                    `**Granted By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `**Duration**: ${durationInput === 'permanent' ? 'Permanent' : durationInput}`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await sendWebhookNotification(webhookEmbed);

            console.log(`Premium granted to ${guild.name} (${serverID}) by ${interaction.user.tag} for ${durationInput}`);
            await interaction.editReply({ content: `Premium granted to **${guild.name}** for ${durationInput}!` });
        } else if (subcommand === 'premium-remove') {
            const serverID = interaction.options.getString('serverid');

            // Validate serverID
            let guild;
            try {
                guild = await interaction.client.guilds.fetch(serverID);
            } catch (error) {
                return interaction.editReply({ content: 'Invalid server ID provided!' });
            }

            const premiumData = await premiumSchema.findOne({ guildID: serverID });
            if (!premiumData || !premiumData.isActive) {
                return interaction.editReply({ content: 'This server does not have premium status!' });
            }

            // Remove premium
            await premiumSchema.deleteOne({ guildID: serverID });

            // Send DM to server owner
            const ownerEmbed = new EmbedBuilder()
                .setTitle('❌ Premium Removed')
                .setDescription(
                    `Premium status has been removed from your server **${guild.name}**.\n` +
                    `**Removed By**: <@${interaction.user.id}> (${interaction.user.tag})`
                )
                .setColor('#FF4500')
                .setTimestamp();
            await sendDMToUser(guild.ownerId, ownerEmbed);
            if (premiumData.redeemedBy && premiumData.redeemedBy !== guild.ownerId) {
                await sendDMToUser(premiumData.redeemedBy, ownerEmbed);
            }

            // Send webhook notification
            const webhookEmbed = new EmbedBuilder()
                .setTitle('🗑️ Premium Removed')
                .setDescription(
                    `**Server**: ${guild.name} (${serverID})\n` +
                    `**Removed By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `**Originally Granted By**: ${premiumData.grantedBy ? `<@${premiumData.grantedBy}>` : 'Unknown'}`
                )
                .setColor('#FF4500')
                .setTimestamp();
            await sendWebhookNotification(webhookEmbed);

            console.log(`Premium removed from ${guild.name} (${serverID}) by ${interaction.user.tag}`);
            await interaction.editReply({ content: `Premium removed from **${guild.name}**!` });
        } else if (subcommand === 'credit-add') {
            const user = interaction.options.getUser('user');
            const amount = interaction.options.getInteger('amount');
            const guild = interaction.guild;

            await creditSchema.updateOne(
                { userID: user.id, guildID: guild.id },
                { $inc: { balance: amount } },
                { upsert: true }
            );

            const embed = new EmbedBuilder()
                .setTitle('💰 Credits Added')
                .setDescription(
                    `**User**: <@${user.id}> (${user.tag})\n` +
                    `**Amount**: ${amount} credits\n` +
                    `**Added By**: <@${interaction.user.id}> (${interaction.user.tag})`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
            await sendDMToUser(user.id, embed);

            const webhookEmbed = new EmbedBuilder()
                .setTitle('💰 Credits Added')
                .setDescription(
                    `**User**: <@${user.id}> (${user.tag})\n` +
                    `**Amount**: ${amount} credits\n` +
                    `**Added By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `**Server**: ${guild.name} (${guild.id})`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await sendWebhookNotification(webhookEmbed);

            console.log(`${interaction.user.tag} added ${amount} credits to ${user.tag} in ${guild.name}`);
        }
    },
};