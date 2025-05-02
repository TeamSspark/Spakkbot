const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const mongoose = require('mongoose');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Check the bot\'s latency and system status'),
    async execute(interaction) {
        try {
            // Defer reply to handle potential delays
            await interaction.deferReply();

            // Calculate bot latency (time between defer and now)
            const sent = await interaction.followUp({ content: 'Pinging...', fetchReply: true });
            const botLatency = sent.createdTimestamp - interaction.createdTimestamp;

            // Calculate Discord API latency
            const apiLatency = Math.round(interaction.client.ws.ping);

            // Check MongoDB connection status
            const mongoStatus = mongoose.connection.readyState === 1 ? '🟢 Connected' : '🔴 Disconnected';

            // Create embed
            const embed = new EmbedBuilder()
                .setTitle('🏓 Sparky Boy Ping')
                .setDescription(
                    'Here\'s the status of Sparky Boy\'s connection and performance!'
                )
                .setColor('#FF4500')
                .setThumbnail(interaction.client.user.displayAvatarURL())
                .addFields(
                    {
                        name: '🤖 Bot Latency',
                        value: `${botLatency}ms ${botLatency < 100 ? '🚀' : botLatency < 200 ? '⚡' : '🐢'}`,
                        inline: true
                    },
                    {
                        name: '🌐 API Latency',
                        value: `${apiLatency}ms ${apiLatency < 100 ? '🚀' : apiLatency < 200 ? '⚡' : '🐢'}`,
                        inline: true
                    },
                    {
                        name: '📜 MongoDB Status',
                        value: mongoStatus,
                        inline: true
                    },
                    {
                        name: '🔗 Uptime',
                        value: `<t:${Math.floor((Date.now() - interaction.client.uptime) / 1000)}:R>`,
                        inline: true
                    }
                )
                .setFooter({ text: 'Sparky Boy is ready to spark your server!' })
                .setTimestamp();

            await interaction.editReply({ content: null, embeds: [embed] });

        } catch (error) {
            console.error(`Error executing /ping in ${interaction.guild.name}: ${error.message}`);
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp({ content: 'An error occurred while checking the ping!', ephemeral: true });
            } else {
                await interaction.reply({ content: 'An error occurred while checking the ping!', ephemeral: true });
            }
        }
    },
};