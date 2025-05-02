const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const creditSchema = require('../../schemas/credits');
const axios = require('axios');
const { topggToken, botID } = require('../../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vote')
        .setDescription('Manage Top.gg voting')
        .addSubcommand(subcommand =>
            subcommand
                .setName('vote')
                .setDescription('Get the link to vote for the bot on Top.gg')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('totalvote')
                .setDescription('Check a user\'s total votes (server owner only)')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to check votes for')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('topgg')
                .setDescription('View total Top.gg votes for the bot')
        ),
    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'vote') {
            const embed = new EmbedBuilder()
                .setTitle('🗳️ Vote for Sparky Boy!')
                .setDescription(
                    `Support us by voting on Top.gg!\n` +
                    `Each vote grants **8719 credits**!\n` +
                    `[Click here to vote](https://top.gg/bot/${botID}/vote)`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
            console.log(`${interaction.user.tag} requested vote link in ${guild.name}`);
        } else if (subcommand === 'totalvote') {
            if (interaction.user.id !== guild.ownerId) {
                return interaction.editReply({ content: 'This command is restricted to the server owner!' });
            }

            const user = interaction.options.getUser('user');
            const creditData = await creditSchema.findOne({ userID: user.id, guildID: guild.id });
            const votes = creditData ? creditData.votes : 0;

            const embed = new EmbedBuilder()
                .setTitle('📊 User Vote Count')
                .setDescription(
                    `**User**: <@${user.id}> (${user.tag})\n` +
                    `**Total Votes**: ${votes}`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
            console.log(`${interaction.user.tag} checked votes for ${user.tag} in ${guild.name}`);
        } else if (subcommand === 'topgg') {
            try {
                const stats = await axios.get(`https://top.gg/api/bots/${botID}/stats`, {
                    headers: { Authorization: topggToken }
                });
                const totalVotes = stats.data.monthlyPoints || 0;

                const embed = new EmbedBuilder()
                    .setTitle('🌟 Top.gg Total Votes')
                    .setDescription(`**Total Votes**: ${totalVotes}`)
                    .setColor('#FFD700')
                    .setTimestamp();
                await interaction.editReply({ embeds: [embed] });
                console.log(`${interaction.user.tag} checked Top.gg votes in ${guild.name}`);
            } catch (error) {
                console.error(`Error fetching Top.gg stats: ${error.message}`);
                await interaction.editReply({ content: 'Failed to fetch Top.gg vote stats!' });
            }
        }
    },
};