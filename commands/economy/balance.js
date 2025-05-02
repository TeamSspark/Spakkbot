const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const creditSchema = require('../../schemas/credits');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('balance')
        .setDescription('Manage your credits')
        .addSubcommand(subcommand =>
            subcommand
                .setName('view')
                .setDescription('Check your or another user\'s balance')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to check balance for')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('transfer')
                .setDescription('Transfer credits to another user')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to transfer credits to')
                        .setRequired(true)
                )
                .addIntegerOption(option =>
                    option
                        .setName('amount')
                        .setDescription('Amount of credits to transfer')
                        .setRequired(true)
                        .setMinValue(1)
                )
        ),
    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'view') {
            const targetUser = interaction.options.getUser('user') || interaction.user;
            const creditData = await creditSchema.findOne({ userID: targetUser.id, guildID: guild.id });
            const balance = creditData ? creditData.balance : 0;

            const embed = new EmbedBuilder()
                .setTitle('💰 Credit Balance')
                .setDescription(
                    `**User**: <@${targetUser.id}> (${targetUser.tag})\n` +
                    `**Balance**: ${balance} credits`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
            console.log(`${interaction.user.tag} checked balance for ${targetUser.tag} in ${guild.name}`);
        } else if (subcommand === 'transfer') {
            const targetUser = interaction.options.getUser('user');
            const amount = interaction.options.getInteger('amount');

            if (targetUser.id === interaction.user.id) {
                return interaction.editReply({ content: 'You cannot transfer credits to yourself!' });
            }

            const senderData = await creditSchema.findOne({ userID: interaction.user.id, guildID: guild.id });
            if (!senderData || senderData.balance < amount) {
                return interaction.editReply({ content: 'You do not have enough credits!' });
            }

            await creditSchema.updateOne(
                { userID: interaction.user.id, guildID: guild.id },
                { $inc: { balance: -amount } }
            );
            await creditSchema.updateOne(
                { userID: targetUser.id, guildID: guild.id },
                { $inc: { balance: amount } },
                { upsert: true }
            );

            const embed = new EmbedBuilder()
                .setTitle('✅ Credit Transfer')
                .setDescription(
                    `**From**: <@${interaction.user.id}> (${interaction.user.tag})\n` +
                    `**To**: <@${targetUser.id}> (${targetUser.tag})\n` +
                    `**Amount**: ${amount} credits`
                )
                .setColor('#FFD700')
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
            console.log(`${interaction.user.tag} transferred ${amount} credits to ${targetUser.tag} in ${guild.name}`);
        }
    },
};