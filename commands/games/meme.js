const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const axios = require('axios');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('meme')
        .setDescription('Get a random meme'),
    async execute(interaction) {
        try {
            const response = await axios.get('https://meme-api.com/gimme');
            const { title, url } = response.data;

            const embed = new EmbedBuilder()
                .setColor('#ffcc00')
                .setTitle(title || 'Here’s a Meme!')
                .setImage(url)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Couldn’t fetch a meme. Try again later!', ephemeral: true });
        }
    },
};