const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const Guild = require('../../models/guildSchema');
const { createSuccessEmbed, createErrorEmbed } = require('../../utils/embeds');

module.exports = {
    category: 'farewell',
    data: new SlashCommandBuilder()
        .setName('farewell')
        .setDescription('Configure the farewell system for your server')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Set up the farewell system')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('The channel to send farewell messages to')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildText))
                .addStringOption(option =>
                    option
                        .setName('message')
                        .setDescription('The farewell message to send (use {user}, {username}, {server}, {count} as placeholders)')
                        .setRequired(false))
                .addStringOption(option =>
                    option
                        .setName('image')
                        .setDescription('URL of the farewell image (Premium only)')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('disable')
                .setDescription('Disable the farewell system'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Check the current farewell system configuration'))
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
                const image = interaction.options.getString('image');
                
                // Update farewell settings
                guildData.farewell.enabled = true;
                guildData.farewell.channelId = channel.id;
                
                if (message) guildData.farewell.message = message;
                
                // Handle image (premium feature)
                if (image) {
                    if (guildData.premium) {
                        guildData.farewell.imageEnabled = true;
                        guildData.farewell.imageUrl = image;
                    } else {
                        await interaction.editReply({ 
                            embeds: [createErrorEmbed('Farewell images are a premium feature. Contact the bot owner to upgrade your server.')] 
                        });
                        return;
                    }
                }
                
                await guildData.save();
                
                await interaction.editReply({ 
                    embeds: [createSuccessEmbed(`Farewell system has been set up. Farewell messages will be sent to ${channel}.`)] 
                });
            }
            else if (subcommand === 'disable') {
                guildData.farewell.enabled = false;
                await guildData.save();
                
                await interaction.editReply({ 
                    embeds: [createSuccessEmbed('Farewell system has been disabled.')] 
                });
            }
            else if (subcommand === 'status') {
                let statusMessage = '';
                
                if (guildData.farewell.enabled) {
                    statusMessage += `✅ Farewell system is enabled\n`;
                    statusMessage += `📝 Farewell message: ${guildData.farewell.message}\n`;
                    statusMessage += `📢 Farewell channel: <#${guildData.farewell.channelId}>\n`;
                    statusMessage += `🖼️ Farewell image: ${guildData.farewell.imageEnabled ? 'Enabled' : 'Disabled'}`;
                    if (guildData.farewell.imageEnabled) {
                        statusMessage += ` (${guildData.farewell.imageUrl})`;
                    }
                    
                    statusMessage += `\n💎 Premium status: ${guildData.premium ? 'Enabled' : 'Disabled'}`;
                } else {
                    statusMessage = '❌ Farewell system is disabled. Use `/farewell setup` to enable it.';
                }
                
                await interaction.editReply({
                    embeds: [{
                        title: 'Farewell System Status',
                        description: statusMessage,
                        color: 0x5865F2,
                        timestamp: new Date()
                    }]
                });
            }
        } catch (error) {
            console.error('Error in farewell setup command:', error);
            await interaction.editReply({ 
                embeds: [createErrorEmbed('There was an error while setting up the farewell system.')] 
            });
        }
    },
};
