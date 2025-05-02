const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { supportServer, botID } = require('../../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Display Sparky Boy\'s commands and features via a category select menu'),
    async execute(interaction) {
        try {
            // Define command categories and their commands
            const categories = [
                {
                    name: '🎉 Giveaway',
                    value: 'giveaway',
                    description: 'Manage exciting giveaways in your server!',
                    commands: [
                        '`/giveaway start` - Start a new giveaway',
                        '`/giveaway end` - End an active giveaway',
                        '`/giveaway reroll` - Reroll giveaway winners'
                    ]
                },
                {
                    name: '🎵 Music',
                    value: 'music',
                    description: 'Play music from YouTube, Spotify, and more!',
                    commands: [
                        '`/music play` - Play a song or playlist',
                        '`/music pause` - Pause the current track',
                        '`/music resume` - Resume playback',
                        '`/music skip` - Skip the current track',
                        '`/music stop` - Stop and clear the queue',
                        '`/music nowplaying` - Show the current track',
                        '`/music volume` - Set volume (0-200%)',
                        '`/music loop` - Set loop mode (Queue/Track/Off)'
                    ]
                },
                {
                    name: '🔨 Moderation',
                    value: 'moderation',
                    description: 'Keep your server safe and organized.',
                    commands: [
                        '`/ban` - Ban a user from the server',
                        '`/unban` - Unban a user from the server',
                        '`/timeout` - Timeout a user in the server',
                        '`/untimeout` - Remove timeout from a user',
                        '`/kick` - Kick a user from the server',
                        '`/tempban` - Temporarily ban a user from the server',
                        '`/purge` - Delete a specified number of messages',
                        '`/warn add` - Warn a user in the server',
                        '`/warn clear` - Clear all warnings for a user'
                    ]
                },
                {
                    name: '💎 Premium',
                    value: 'premium',
                    description: 'Unlock exclusive features with premium!',
                    commands: [
                        '`/premium redeem` - Redeem a premium code'
                    ]
                },
                {
                    name: '🗳️ Voting',
                    value: 'voting',
                    description: 'Vote for the bot on Top.gg and earn credits!',
                    commands: [
                        '`/vote vote` - Get the Top.gg vote link',
                        '`/vote totalvote` - Check a user\'s total votes',
                        '`/vote topgg` - View total Top.gg votes'
                    ]
                },
                {
                    name: '💰 Economy',
                    value: 'economy',
                    description: 'Manage credits and shop items.',
                    commands: [
                        '`/balance view` - Check your or another user\'s balance',
                        '`/balance transfer` - Transfer credits to another user'
                    ]
                },
                {
                    name: '⚙️ Utility',
                    value: 'utility',
                    description: 'Useful tools for server management.',
                    commands: [
                        '`/ping` - Check the bot\'s latency and status',
                        '`/help` - Show this help menu',
                        '`/boosting toggle` - Enable/disable boost announcements',
                        '`/boosting setup` - Set up boost announcement channel and message',
                        '`/boosting image` - Set a custom boost image (Premium)',
                        '`/boosting test` - Send a test boost announcement'
                    ]
                },
                {
                    name: '👑 Owner',
                    value: 'owner',
                    description: 'Commands for bot owners only.',
                    commands: [
                        '`/owner premium-grant` - Grant premium to a server',
                        '`/owner premium-remove` - Remove premium from a server',
                        '`/owner credit-add` - Add credits to a user'
                    ]
                }
            ];

            // Initial embed
            const initialEmbed = new EmbedBuilder()
                .setTitle('🌟 Sparky Boy Help Menu')
                .setDescription(
                    ':fire: **Welcome to Sparky Boy!**\n' +
                    'Sparky Boy is your ultimate Discord companion, packed with powerful features to manage your server, play music, host giveaways, and more! Select a category from the dropdown below to explore available commands.\n\n' +
                    ':rocket: **Getting Started**\n' +
                    'Choose a category to view its commands and details.'
                )
                .setColor('#FF4500')
                .setThumbnail(interaction.client.user.displayAvatarURL())
                .setImage('https://example.com/sparky-boy-banner.png')
                .setFooter({ text: 'Need more help? Join our support server!' })
                .setTimestamp()
                .addFields(
                    {
                        name: ':link: Quick Links',
                        value: `[Support Server](${supportServer}) | [Invite Sparky Boy](https://discord.com/oauth2/authorize?client_id=${botID}&scope=bot+applications.commands&permissions=8)`,
                        inline: false
                    },
                    {
                        name: '💡 Pro Tips',
                        value: '• Unlock premium features with `/owner premium-code` or `/premium redeem`!\n' +
                               '• Use `/music play` to vibe with your favorite tracks!\n' +
                               '• Host epic giveaways with `/giveaway start`!\n' +
                               '• Earn credits with `/vote`!',
                        inline: false
                    }
                );

            // Create select menu
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('help_category')
                .setPlaceholder('Select a category')
                .addOptions(
                    categories.map(category => 
                        new StringSelectMenuOptionBuilder()
                            .setLabel(category.name)
                            .setValue(category.value)
                            .setDescription(category.description)
                    )
                );

            // Create buttons
            const buttons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setLabel('Invite Sparky Boy')
                        .setStyle(ButtonStyle.Link)
                        .setURL(`https://discord.com/oauth2/authorize?client_id=${botID}&scope=bot+applications.commands&permissions=8`),
                    new ButtonBuilder()
                        .setLabel('Support Server')
                        .setStyle(ButtonStyle.Link)
                        .setURL(supportServer)
                );

            // Create select menu row
            const selectRow = new ActionRowBuilder().addComponents(selectMenu);

            // Store categories for select menu handling
            interaction.client.helpCategories = categories;

            console.log(`Displayed help menu for ${interaction.user.tag} in ${interaction.guild.name}`);
            await interaction.reply({ embeds: [initialEmbed], components: [selectRow, buttons] });
        } catch (error) {
            console.error(`Error executing /help in ${interaction.guild.name}: ${error.message}`);
            await interaction.reply({ content: 'An error occurred while displaying the help menu!', ephemeral: true });
        }
    },
};