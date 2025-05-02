const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const premiumSchema = require('../../schemas/premium');
const premiumCodeSchema = require('../../schemas/premiumCode');
const axios = require('axios');
const { premiumWebhookURL } = require('../../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('premium')
        .setDescription('Redeem a premium code for your server')
        .addSubcommand(subcommand =>
            subcommand
                .setName('redeem')
                .setDescription('Redeem a premium code to activate premium status')
                .addStringOption(option =>
                    option
                        .setName('code')
                        .setDescription('The premium code to redeem')
                        .setRequired(true)
                )
        ),
    async execute(interaction) {
        if (interaction.options.getSubcommand() !== 'redeem') {
            return interaction.reply({ content: 'Invalid subcommand!', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        const code = interaction.options.getString('code').toUpperCase();
        const guild = interaction.guild;

        if (!guild) {
            return interaction.editReply({ content: 'This command must be used in a server!', ephemeral: true });
        }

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

        try {
            // Validate code
            const codeData = await premiumCodeSchema.findOne({ code, isRedeemed: false });
            if (!codeData) {
                return interaction.editReply({ content: 'Invalid or already redeemed premium code!' });
            }

            // Check if code is expired
            if (codeData.expiresAt && new Date() > codeData.expiresAt) {
                await premiumCodeSchema.updateOne({ code }, { isRedeemed: true });
                return interaction.editReply({ content: 'This premium code has expired!' });
            }

            // Check if server already has premium
            const existingPremium = await premiumSchema.findOne({ guildID: guild.id, isActive: true });
            if (existingPremium) {
                return interaction.editReply({ content: 'This server already has active premium status!' });
            }

            // Grant premium with retry for rate limits
            const maxRetries = 3;
            let retryCount = 0;
            while (retryCount < maxRetries) {
                try {
                    await premiumSchema.updateOne(
                        { guildID: guild.id },
                        {
                            guildID: guild.id,
                            isActive: true,
                            grantedBy: codeData.createdBy,
                            redeemedBy: interaction.user.id,
                            expiresAt: codeData.expiresAt
                        },
                        { upsert: true }
                    );
                    break;
                } catch (error) {
                    if (error.code === 429) {
                        retryCount++;
                        const retryAfter = error.retryAfter || 1000;
                        console.log(`Rate limited redeeming premium for ${guild.id}, retrying after ${retryAfter}ms (attempt ${retryCount}/${maxRetries})`);
                        await new Promise(resolve => setTimeout(resolve, retryAfter));
                    } else {
                        throw error;
                    }
                }
            }
            if (retryCount >= maxRetries) {
                throw new Error('Failed to grant premium after maximum retries');
            }

            // Mark code as redeemed
            await premiumCodeSchema.updateOne({ code }, { isRedeemed: true, redeemedBy: interaction.user.id, redeemedAt: new Date() });

            // Create confirmation embed
            const embed = new EmbedBuilder()
                .setTitle('🎉 Premium Redeemed')
                .setDescription(
                    `Premium status has been activated for **${guild.name}**!\n` +
                    `**Code**: \`${code}\`\n` +
                    `**Duration**: ${codeData.duration === 'permanent' ? 'Permanent' : codeData.duration}\n` +
                    `**Redeemed By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `${codeData.expiresAt ? `**Expires**: <t:${Math.floor(codeData.expiresAt.getTime() / 1000)}:F>` : ''}`
                )
                .setColor('#FFD700')
                .setThumbnail(guild.iconURL())
                .setFooter({ text: 'Sparky Boy Premium' })
                .setTimestamp();

            // Send DM to server owner and redeemer
            await sendDMToUser(guild.ownerId, embed);
            if (guild.ownerId !== interaction.user.id) {
                await sendDMToUser(interaction.user.id, embed);
            }

            // Send webhook notification
            const webhookEmbed = new EmbedBuilder()
                .setTitle('✅ Premium Code Redeemed')
                .setDescription(
                    `**Code**: \`${code}\`\n` +
                    `**Server**: ${guild.name} (${guild.id})\n` +
                    `**Redeemed By**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `**Duration**: ${codeData.duration === 'permanent' ? 'Permanent' : codeData.duration}\n` +
                    `**Created By**: <@${codeData.createdBy}>`
                )
                .setColor('#FFD700')
                .setThumbnail(guild.iconURL())
                .setTimestamp();
            await sendWebhookNotification(webhookEmbed);

            console.log(`Premium code ${code} redeemed by ${interaction.user.tag} for ${guild.name} (${guild.id}) with duration ${codeData.duration}`);
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error executing /premium redeem by ${interaction.user.tag} in ${guild.name}: ${error.message}`);
            const errorMessage = 'An error occurred while redeeming the premium code! Please try again later.';

            try {
                await interaction.editReply({ content: errorMessage });
            } catch (followUpError) {
                console.error(`Error sending error reply for /premium redeem: ${followUpError.message}`);
            }
        }
    },
};