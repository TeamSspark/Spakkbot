const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'welcome',
    data: new SlashCommandBuilder()
        .setName('welcome')
        .setDescription('Configure the welcome system for your server')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Set up the welcome system')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('The channel to send welcome messages to')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildText))
                .addStringOption(option =>
                    option
                        .setName('message')
                        .setDescription('The welcome message to send (use {user}, {username}, {server}, {count} as placeholders)')
                        .setRequired(false))
                .addBooleanOption(option =>
                    option
                        .setName('dm')
                        .setDescription('Whether to send a DM to new members')
                        .setRequired(false))
                .addStringOption(option =>
                    option
                        .setName('dm_message')
                        .setDescription('The DM to send to new members (use {user}, {username}, {server}, {count} as placeholders)')
                        .setRequired(false))
                .addStringOption(option =>
                    option
                        .setName('image')
                        .setDescription('URL of the welcome image (Premium only)')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('disable')
                .setDescription('Disable the welcome system'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Check the current welcome system configuration'))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    
    async execute(interaction) {
        // Defer reply since this might take some time
        await interaction.deferReply();
        
        const subcommand = interaction.options.getSubcommand();
        
        try {
            let guildData = await Guild.findOne({ guildId: interaction.guild.id });
            
            // If guild not in database, create it
            if (!guildData) {
                guildData = new Guild({
                    guildId: interaction.guild.id,
                    premium: false,
                    welcome: {
                        enabled: false,
                        channelId: null,
                        message: 'Welcome {user} to {server}! You are member #{count}.',
                        dmEnabled: false,
                        dmMessage: 'Welcome to {server}! We hope you enjoy your stay!',
                        imageEnabled: false,
                        imageUrl: null
                    },
                    farewell: {
                        enabled: false,
                        channelId: null,
                        message: 'Goodbye {user}! We will miss you!',
                        imageEnabled: false,
                        imageUrl: null
                    }
                });
            }
            
            if (subcommand === 'setup') {
                const channel = interaction.options.getChannel('channel');
                const message = interaction.options.getString('message');
                const dm = interaction.options.getBoolean('dm');
                const dmMessage = interaction.options.getString('dm_message');
                const image = interaction.options.getString('image');
                
                // Update welcome settings
                guildData.welcome.enabled = true;
                guildData.welcome.channelId = channel.id;
                
                if (message) guildData.welcome.message = message;
                
                if (dm !== null) {
                    guildData.welcome.dmEnabled = dm;
                }
                
                if (dmMessage) guildData.welcome.dmMessage = dmMessage;
                
                // Handle image (premium feature)
                if (image) {
                    if (guildData.premium) {
                        guildData.welcome.imageEnabled = true;
                        guildData.welcome.imageUrl = image;
                    } else {
                        await interaction.editReply({ 
                            embeds: [createErrorEmbed('Welcome images are a premium feature. Contact the bot owner to upgrade your server.')] 
                        });
                        return;
                    }
                }
                
                await guildData.save();
                
                await interaction.editReply({ 
                    embeds: [createSuccessEmbed(`Welcome system has been set up. Welcome messages will be sent to ${channel}.`)] 
                });
            }
            else if (subcommand === 'disable') {
                guildData.welcome.enabled = false;
                await guildData.save();
                
                await interaction.editReply({ 
                    embeds: [createSuccessEmbed('Welcome system has been disabled.')] 
                });
            }
            else if (subcommand === 'status') {
                let statusMessage = '';
                
                if (guildData.welcome.enabled) {
                    statusMessage += `✅ Welcome system is enabled\n`;
                    statusMessage += `📝 Welcome message: ${guildData.welcome.message}\n`;
                    statusMessage += `📢 Welcome channel: <#${guildData.welcome.channelId}>\n`;
                    statusMessage += `📬 DM to new members: ${guildData.welcome.dmEnabled ? 'Enabled' : 'Disabled'}\n`;
                    
                    if (guildData.welcome.dmEnabled) {
                        statusMessage += `📝 DM message: ${guildData.welcome.dmMessage}\n`;
                    }
                    
                    statusMessage += `🖼️ Welcome image: ${guildData.welcome.imageEnabled ? 'Enabled' : 'Disabled'}`;
                    if (guildData.welcome.imageEnabled) {
                        statusMessage += ` (${guildData.welcome.imageUrl})`;
                    }
                    
                    statusMessage += `\n💎 Premium status: ${guildData.premium ? 'Enabled' : 'Disabled'}`;
                } else {
                    statusMessage = '❌ Welcome system is disabled. Use `/welcome setup` to enable it.';
                }
                
                await interaction.editReply({
                    embeds: [{
                        title: 'Welcome System Status',
                        description: statusMessage,
                        color: 0x5865F2,
                        timestamp: new Date()
                    }]
                });
            }
        } catch (error) {
            console.error('Error in welcome setup command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while setting up the welcome system.')] 
            });
        }
    },
};
