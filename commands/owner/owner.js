const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const premiumSchema = require('../../schemas/premium');
const premiumCodeSchema = require('../../schemas/premiumCode');
const creditSchema = require('../../schemas/credits');
const axios = require('axios');
const { premiumWebhookURL, owners } = require('../../config.json');
const { v4: uuidv4 } = require('uuid');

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
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('premium-list')
                .setDescription('List all premium servers')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('premium-code')
                .setDescription('Generate a premium code and DM it to a user')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to receive the premium code')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('duration')
                        .setDescription('Duration for the premium code (e.g., 7d, 1h, permanent)')
                        .setRequired(true)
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
                return true;
            } catch (error) {
                console.error(`Failed to send DM to user ${userID}: ${error.message}`);
                return false;
            }
        }

        // Helper function to parse duration
        function parseDuration(durationInput) {
            if (durationInput === 'permanent') {
                return { expiresAt: null, duration: 'permanent' };
            }
            const match = durationInput.match(/^(\d+)([smhd])$/);
            if (!match) {
                return null;
            }
            const amount = parseInt(match[1]);
            const unit = match[2];
            const now = new Date();
            let expiresAt;
            if (unit === 's') expiresAt = new Date(now.getTime() + amount * 1000);
            else if (unit === 'm') expiresAt = new Date(now.getTime() + amount * 30 * 24 * 60 * 60 * 1000);
            else if (unit === 'h') expiresAt = new Date(now.getTime() + amount * 60 * 60 * 1000);
            else if (unit === 'd') expiresAt = new Date(now.getTime() + amount * 24 * 60 * 60 * 1000);
            return { expiresAt, duration: durationInput };
        }

        try {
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
                const durationData = parseDuration(durationInput);
                if (!durationData) {
                    return interaction.editReply({ content: 'Invalid duration format! Use e.g., 1s, 1h, 1d, or permanent.' });
                }
                const { expiresAt } = durationData;

                // Grant premium with retry for rate limits
                const maxRetries = 3;
                let retryCount = 0;
                while (retryCount < maxRetries) {
                    try {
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
                        break;
                    } catch (error) {
                        if (error.code === 429) {
                            retryCount++;
                            const retryAfter = error.retryAfter || 1000;
                            console.log(`Rate limited granting premium to ${serverID}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, retryAfter));
                        } else {
                            throw error;
                        }
                    }
                }
                if (retryCount >= maxRetries) {
                    throw new Error('Failed to grant premium after maximum retries');
                }

                // Send DM to server owner and executor
                const ownerEmbed = new EmbedBuilder()
                    .setTitle('🎉 Premium Activated')
                    .setDescription(
                        `Your server **${guild.name}** has been granted ${durationInput === 'permanent' ? 'permanent' : durationInput} premium status!\n` +
                        `**Granted By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                        `${expiresAt ? `**Expires**: <t:${Math.floor(expiresAt.getTime() / 1000)}:F>` : ''}`
                    )
                    .setColor('#FFD700')
                    .setThumbnail(guild.iconURL())
                    .setFooter({ text: 'Sparky Boy Premium' })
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
                    .setThumbnail(guild.iconURL())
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
                    .setThumbnail(guild.iconURL())
                    .setFooter({ text: 'Sparky Boy Premium' })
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
                    .setThumbnail(guild.iconURL())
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
                    .setThumbnail(user.displayAvatarURL())
                    .setFooter({ text: 'Sparky Boy Credits' })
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
                    .setThumbnail(user.displayAvatarURL())
                    .setTimestamp();
                await sendWebhookNotification(webhookEmbed);

                console.log(`${interaction.user.tag} added ${amount} credits to ${user.tag} in ${guild.name}`);
            } else if (subcommand === 'premium-list') {
                const premiumServers = await premiumSchema.find({ isActive: true });
                const totalPremium = premiumServers.length;

                if (totalPremium === 0) {
                    return interaction.editReply({ content: 'No servers currently have premium status.' });
                }

                // Paginate results (10 servers per embed)
                const serversPerPage = 10;
                const embeds = [];
                for (let i = 0; i < premiumServers.length; i += serversPerPage) {
                    const pageServers = premiumServers.slice(i, i + serversPerPage);
                    let description = `**Total Premium Servers**: ${totalPremium}\n\n`;
                    for (const server of pageServers) {
                        let guildName = 'Unknown Server';
                        try {
                            const guild = await interaction.client.guilds.fetch(server.guildID);
                            guildName = guild.name;
                        } catch (error) {
                            console.error(`Failed to fetch guild ${server.guildID}: ${error.message}`);
                        }
                        description += `**${guildName}** (${server.guildID})\n` +
                                      `**Granted By**: ${server.grantedBy ? `<@${server.grantedBy}>` : 'Unknown'}\n` +
                                      `**Expires**: ${server.expiresAt ? `<t:${Math.floor(server.expiresAt.getTime() / 1000)}:F>` : 'Permanent'}\n\n`;
                    }

                    const embed = new EmbedBuilder()
                        .setTitle('🌟 Premium Server List')
                        .setDescription(description)
                        .setColor('#FFD700')
                        .setFooter({ text: `Page ${Math.floor(i / serversPerPage) + 1} of ${Math.ceil(premiumServers.length / serversPerPage)} | Sparky Boy Premium` })
                        .setTimestamp();
                    embeds.push(embed);
                }

                await interaction.editReply({ embeds: [embeds[0]] });
                console.log(`${interaction.user.tag} listed ${totalPremium} premium servers`);
            } else if (subcommand === 'premium-code') {
                const user = interaction.options.getUser('user');
                const durationInput = interaction.options.getString('duration').toLowerCase();

                // Parse duration
                const durationData = parseDuration(durationInput);
                if (!durationData) {
                    return interaction.editReply({ content: 'Invalid duration format! Use e.g., 1s, 1h, 1d, or permanent.' });
                }
                const { expiresAt, duration } = durationData;

                // Generate unique code
                const code = uuidv4().substring(0, 8).toUpperCase();
                await premiumCodeSchema.create({
                    code,
                    duration,
                    expiresAt,
                    createdBy: interaction.user.id,
                    targetUser: user.id
                });

                // Send DM to user
                const dmEmbed = new EmbedBuilder()
                    .setTitle('🎫 Premium Code Generated')
                    .setDescription(
                        `You have received a premium code for Sparky Boy!\n` +
                        `**Code**: \`${code}\`\n` +
                        `**Duration**: ${duration === 'permanent' ? 'Permanent' : duration}\n` +
                        `**Redeem**: Use \`/premium redeem ${code}\` in your server.\n` +
                        `${expiresAt ? `**Expires**: <t:${Math.floor(expiresAt.getTime() / 1000)}:F>` : ''}`
                    )
                    .setColor('#FFD700')
                    .setThumbnail(user.displayAvatarURL())
                    .setFooter({ text: 'Sparky Boy Premium' })
                    .setTimestamp();
                const dmSent = await sendDMToUser(user.id, dmEmbed);

                // Send webhook notification
                const webhookEmbed = new EmbedBuilder()
                    .setTitle('🔑 Premium Code Generated')
                    .setDescription(
                        `**Code**: \`${code}\`\n` +
                        `**Duration**: ${duration === 'permanent' ? 'Permanent' : duration}\n` +
                        `**Created By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                        `**Sent To**: <@${user.id}> (${user.tag})`
                    )
                    .setColor('#FFD700')
                    .setThumbnail(user.displayAvatarURL())
                    .setTimestamp();
                await sendWebhookNotification(webhookEmbed);

                console.log(`Premium code ${code} generated by ${interaction.user.tag} for ${user.tag} with duration ${duration}`);
                await interaction.editReply({ content: `Premium code \`${code}\` generated and ${dmSent ? 'sent to' : 'failed to send to'} ${user.tag}!` });
            }
        } catch (error) {
            console.error(`Error executing /owner ${subcommand} by ${interaction.user.tag}: ${error.message}`);
            const errorMessage = `An error occurred while executing /owner ${subcommand}!`;

            try {
                await interaction.editReply({ content: errorMessage });
            } catch (followUpError) {
                console.error(`Error sending error reply for /owner ${subcommand}: ${followUpError.message}`);
            }
        }
    },
};