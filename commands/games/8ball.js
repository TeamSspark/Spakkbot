const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const axios = require('axios');

const eightBallAnswers = [
    'It is certain.',
    'Without a doubt.',
    'Reply hazy, try again.',
    'Don’t count on it.',
    'My sources say no.',
    'Outlook not so good.',
    'Signs point to yes.',
    'Ask again later.',
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('8ball')
        .setDescription('Ask the Magic 8-Ball a question')
        .addStringOption(option =>
            option
                .setName('question')
                .setDescription('Your question for the Magic 8-Ball (optional)')
                .setRequired(false)
        ),
    async execute(interaction) {
        try {
            let question;

            // Get user-provided question, if any
            const userQuestion = interaction.options.getString('question');

            if (userQuestion) {
                question = userQuestion;
            } else {
                // Fetch a random yes/no question from OpenTDB API
                const response = await axios.get('https://opentdb.com/api.php?amount=1&type=boolean');
                if (!response.data.results[0]) {
                    throw new Error('Failed to fetch a question from the API.');
                }
                // Decode HTML entities in the question (e.g., &quot; to ")
                question = response.data.results[0].question.replace(/&quot;/g, '"').replace(/&#039;/g, "'");
            }

            // Select a random Magic 8-Ball answer
            const answer = eightBallAnswers[Math.floor(Math.random() * eightBallAnswers.length)];

            // Create a visually appealing embed
            const embed = new EmbedBuilder()
                .setColor('#00ff88')
                .setTitle('🎱 Magic 8-Ball')
                .addFields(
                    { name: 'Question', value: question },
                    { name: 'Answer', value: answer }
                )
                .setFooter({ text: `Asked by ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Oops, something went wrong fetching a question or processing your request! Try again later.', ephemeral: true });
        }
    },
};