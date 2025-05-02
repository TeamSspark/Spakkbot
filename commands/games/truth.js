const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const axios = require('axios');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('truthordare')
        .setDescription('Get a random truth or dare question or provide your own')
        .addStringOption(option =>
            option
                .setName('type')
                .setDescription('Choose truth or dare')
                .setRequired(true)
                .addChoices(
                    { name: 'Truth', value: 'truth' },
                    { name: 'Dare', value: 'dare' }
                )
        )
        .addStringOption(option =>
            option
                .setName('question')
                .setDescription('Your truth or dare question (optional)')
                .setRequired(false)
        ),
    async execute(interaction) {
        try {
            const type = interaction.options.getString('type');
            const userQuestion = interaction.options.getString('question');
            let question;

            if (userQuestion) {
                question = userQuestion;
            } else {
                // Fetch a random truth or dare question from the API
                const response = await axios.get(`https://api.truthordarebot.xyz/v1/${type}`);
                if (!response.data?.question) {
                    throw new Error(`Failed to fetch a ${type} question from the API.`);
                }
                // Decode HTML entities in the question
                question = response.data.question.replace(/"/g, '"').replace(/'/g, "'");
            }

            // Create a visually appealing embed
            const embed = new EmbedBuilder()
                .setColor(type === 'truth' ? '#ff0066' : '#ff9900')
                .setTitle(type === 'truth' ? '🗣️ Truth' : '😈 Dare')
                .setDescription(question)
                .setFooter({ text: `Asked by ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: `Oops, something went wrong fetching a ${interaction.options.getString('type')} question or processing your request! Try again later.`, ephemeral: true });
        }
    },
};