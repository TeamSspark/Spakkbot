const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } = require('discord.js');
const giveawaySchema = require('../../schemas/giveaway');
const ms = require('ms');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('giveaway')
        .setDescription('Manage giveaways (requires Manage Server).')
        .addSubcommand(subcommand =>
            subcommand
                .setName('start')
                .setDescription('Start a new giveaway.')
                .addChannelOption(option =>
                    option.setName('channel')
                        .setDescription('The channel to send the giveaway to')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('time')
                        .setDescription('Duration of the giveaway (e.g., "1d", "30m", "10s")')
                        .setRequired(true))
                .addIntegerOption(option =>
                    option.setName('winners')
                        .setDescription('Number of winners')
                        .setRequired(true)
                        .setMinValue(1))
                .addStringOption(option =>
                    option.setName('prize')
                        .setDescription('The prize for the giveaway')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('end')
                .setDescription('End a giveaway early.')
                .addStringOption(option =>
                    option.setName('message_id')
                        .setDescription('The message ID of the giveaway')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('reroll')
                .setDescription('Reroll winners for a giveaway.')
                .addStringOption(option =>
                    option.setName('message_id')
                        .setDescription('The message ID of the giveaway')
                        .setRequired(true))),
    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
            return interaction.reply({ content: 'You need Manage Server permissions to use this command!', ephemeral: true });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'start') {
            const channel = interaction.options.getChannel('channel');
            const time = interaction.options.getString('time');
            const winners = interaction.options.getInteger('winners');
            const prize = interaction.options.getString('prize');

            const duration = ms(time);
            if (!duration) {
                return interaction.reply({ content: 'Invalid time format! Use "1d", "30m", "10s", etc.', ephemeral: true });
            }

            const endTime = new Date(Date.now() + duration);
            const embed = new EmbedBuilder()
                .setTitle('🎉 New Giveaway!')
                .setDescription(`**Prize**: ${prize}\n**Winners**: ${winners}\n**Ends**: <t:${Math.floor(endTime.getTime() / 1000)}:R>\n**Hosted by**: <@${interaction.user.id}>`)
                .setColor('#FFD700')
                .setFooter({ text: 'Click the button to enter!', iconURL: interaction.client.user.avatarURL() })
                .setTimestamp();

            const button = new ButtonBuilder()
                .setCustomId('giveaway_enter')
                .setLabel('Enter Giveaway')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🎉');

            const row = new ActionRowBuilder().addComponents(button);

            const message = await channel.send({ embeds: [embed], components: [row] });

            await giveawaySchema.create({
                guildID: interaction.guild.id,
                channelID: channel.id,
                messageID: message.id,
                endTime,
                winners,
                prize,
                entrants: [],
                active: true,
            });

            await interaction.reply({ content: `Giveaway started in <#${channel.id}>!`, ephemeral: true });

            setTimeout(() => endGiveaway(interaction.client, message.id), duration);
        } else if (subcommand === 'end') {
            const messageID = interaction.options.getString('message_id');
            await endGiveaway(interaction.client, messageID, interaction);
        } else if (subcommand === 'reroll') {
            const messageID = interaction.options.getString('message_id');
            await rerollGiveaway(interaction.client, messageID, interaction);
        }
    },
};

async function endGiveaway(client, messageID, interaction = null) {
    const giveaway = await giveawaySchema.findOne({ messageID, active: true });
    if (!giveaway) {
        if (interaction) {
            return interaction.reply({ content: 'No active giveaway found for that message ID!', ephemeral: true });
        }
        return;
    }

    const channel = await client.channels.fetch(giveaway.channelID).catch(() => null);
    if (!channel) {
        await giveawaySchema.updateOne({ messageID }, { active: false });
        if (interaction) {
            return interaction.reply({ content: 'Giveaway channel not found!', ephemeral: true });
        }
        return;
    }

    const message = await channel.messages.fetch(messageID).catch(() => null);
    if (!message) {
        await giveawaySchema.updateOne({ messageID }, { active: false });
        if (interaction) {
            return interaction.reply({ content: 'Giveaway message not found!', ephemeral: true });
        }
        return;
    }

    if (giveaway.entrants.length === 0) {
        const embed = new EmbedBuilder()
            .setTitle('🎉 Giveaway Ended!')
            .setDescription(`**Prize**: ${giveaway.prize}\n**Winners**: None (no entrants)\n**Hosted by**: Unknown`)
            .setColor('#FF4500')
            .setFooter({ text: 'Giveaway ended with no winners.', iconURL: client.user.avatarURL() })
            .setTimestamp();

        await message.edit({ embeds: [embed], components: [] });
        await giveawaySchema.updateOne({ messageID }, { active: false });
        await channel.send('Giveaway ended with no winners due to no entrants!');
        if (interaction) {
            await interaction.reply({ content: 'Giveaway ended with no winners due to no entrants!', ephemeral: true });
        }
        return;
    }

    const winners = [];
    const entrants = [...giveaway.entrants];
    const winnerCount = Math.min(giveaway.winners, entrants.length);
    for (let i = 0; i < winnerCount; i++) {
        if (entrants.length === 0) break;
        const index = Math.floor(Math.random() * entrants.length);
        winners.push(entrants.splice(index, 1)[0]);
    }

    const embed = new EmbedBuilder()
        .setTitle('🎉 Giveaway Ended!')
        .setDescription(`**Prize**: ${giveaway.prize}\n**Winners**: ${winners.map(id => `<@${id}>`).join(', ')}\n**Hosted by**: Unknown`)
        .setColor('#FF4500')
        .setFooter({ text: 'Congratulations to the winners!', iconURL: client.user.avatarURL() })
        .setTimestamp();

    await message.edit({ embeds: [embed], components: [] });
    await giveawaySchema.updateOne({ messageID }, { active: false });
    await channel.send(`Giveaway ended! Winners: ${winners.map(id => `<@${id}>`).join(', ')}`);
    if (interaction) {
        await interaction.reply({ content: `Giveaway ended! Winners: ${winners.map(id => `<@${id}>`).join(', ')}`, ephemeral: true });
    }
}

async function rerollGiveaway(client, messageID, interaction) {
    const giveaway = await giveawaySchema.findOne({ messageID });
    if (!giveaway) {
        return interaction.reply({ content: 'No giveaway found for that message ID!', ephemeral: true });
    }

    const channel = await client.channels.fetch(giveaway.channelID).catch(() => null);
    if (!channel) {
        return interaction.reply({ content: 'Giveaway channel not found!', ephemeral: true });
    }

    const message = await channel.messages.fetch(messageID).catch(() => null);
    if (!message) {
        return interaction.reply({ content: 'Giveaway message not found!', ephemeral: true });
    }

    if (giveaway.entrants.length === 0) {
        return interaction.reply({ content: 'Cannot reroll: No entrants in the giveaway!', ephemeral: true });
    }

    const winners = [];
    const entrants = [...giveaway.entrants];
    const winnerCount = Math.min(giveaway.winners, entrants.length);
    for (let i = 0; i < winnerCount; i++) {
        if (entrants.length === 0) break;
        const index = Math.floor(Math.random() * entrants.length);
        winners.push(entrants.splice(index, 1)[0]);
    }

    const embed = new EmbedBuilder()
        .setTitle('🎉 Giveaway Rerolled!')
        .setDescription(`**Prize**: ${giveaway.prize}\n**New Winners**: ${winners.map(id => `<@${id}>`).join(', ')}\n**Hosted by**: Unknown`)
        .setColor('#FF4500')
        .setFooter({ text: 'Congratulations to the new winners!', iconURL: client.user.avatarURL() })
        .setTimestamp();

    await message.edit({ embeds: [embed], components: [] });
    await channel.send(`Giveaway rerolled! New winners: ${winners.map(id => `<@${id}>`).join(', ')}`);
    await interaction.reply({ content: `Giveaway rerolled! New winners: ${winners.map(id => `<@${id}>`).join(', ')}`, ephemeral: true });
}