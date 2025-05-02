const { Client, Collection, Events, GatewayIntentBits, REST, Routes, EmbedBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const { Player } = require('discord-player');
const { YouTubeExtractor, SpotifyExtractor, SoundCloudExtractor } = require('@discord-player/extractor');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const axios = require('axios');
const Topgg = require('@top-gg/sdk');
const express = require('express');
const { token, mongoURL, botID, premiumWebhookURL, topggToken, voteChannelID } = require('./config.json');
const premiumSchema = require('./schemas/premium');
const giveawaySchema = require('./schemas/giveaway');
const boostingSchema = require('./schemas/boosting');
const creditSchema = require('./schemas/credits');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildModeration, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates] });

client.commands = new Collection();
client.player = new Player(client, {
    ytdlOptions: {
        quality: 'highestaudio',
        highWaterMark: 1 << 25
    }
});

// Initialize extractors
client.player.extractors.register(YouTubeExtractor, {});
client.player.extractors.register(SpotifyExtractor, {});
client.player.extractors.register(SoundCloudExtractor, {});

// Top.gg setup
const topgg = new Topgg.Api(topggToken);
const app = express();

app.post('/topgg-vote', async (req, res) => {
    try {
        const vote = req.body;
        const user = await client.users.fetch(vote.user);
        const guild = client.guilds.cache.find(g => g.members.cache.has(vote.user)) || { name: 'Unknown Server', id: 'N/A' };
        await creditSchema.updateOne(
            { userID: vote.user, guildID: guild.id },
            { $inc: { balance: 8719, votes: 1 } },
            { upsert: true }
        );

        const embed = new EmbedBuilder()
            .setTitle('🎉 Thank You for Voting!')
            .addFields(
                { name: '👤 • User', value: `<@${vote.user}> (${user.tag})`, inline: true },
                { name: '💰 • Reward', value: 'Voter Perks + 8719 Credits', inline: true },
                { name: '📅 • Date', value: new Date().toLocaleDateString(), inline: true }
            )
            .setFooter({ text: 'Thanks for supporting us!' })
            .setTimestamp()
            .setColor('#FFD700');

        const voteChannel = client.channels.cache.get(voteChannelID);
        if (voteChannel) {
            await voteChannel.send({ embeds: [embed] });
        } else {
            console.error(`Vote channel ${voteChannelID} not found`);
        }

        console.log(`Vote received from ${user.tag} in ${guild.name}`);
        res.status(200).send('Vote processed successfully');
    } catch (error) {
        console.error(`Error processing Top.gg vote: ${error.message}`);
        res.status(500).send('Error processing vote');
    }
});

app.listen(8088, () => console.log('Top.gg webhook server running on port 8088'));

const foldersPath = path.join(__dirname, 'commands');
let commandFolders;

try {
    commandFolders = fs.readdirSync(foldersPath);
} catch (error) {
    console.error(`Error reading commands folder: ${error.message}`);
    process.exit(1);
}

let loadedCommands = 0;
let failedCommands = [];

for (const folder of commandFolders) {
    const commandsPath = path.join(foldersPath, folder);
    let commandFiles;
    try {
        commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    } catch (error) {
        console.error(`Error reading ${folder} folder: ${error.message}`);
        failedCommands.push(`Folder ${folder}: ${error.message}`);
        continue;
    }

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        try {
            const command = require(filePath);
            if ('data' in command && 'execute' in command) {
                client.commands.set(command.data.name, command);
                loadedCommands++;
            } else {
                failedCommands.push(`Command ${file}: Missing required "data" or "execute" property`);
            }
        } catch (error) {
            failedCommands.push(`Command ${file}: ${error.message}`);
        }
    }
}

if (failedCommands.length > 0) {
    console.log(`Commands failed to load: ${failedCommands.length}`);
    console.log(`Failed commands:\n${failedCommands.join('\n')}`);
} else {
    console.log('All commands loaded');
}

const eventsPath = path.join(__dirname, 'events');
let eventFiles;

try {
    eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
} catch (error) {
    console.error(`Error reading events folder: ${error.message}`);
    process.exit(1);
}

for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    try {
        const event = require(filePath);
        if (event.once) {
            client.once(event.name, (...args) => event.execute(...args));
        } else {
            client.on(event.name, (...args) => event.execute(...args));
        }
    } catch (error) {
        console.error(`Error loading event ${file}: ${error.message}`);
    }
}

const commands = [];
for (const command of client.commands.values()) {
    commands.push(command.data.toJSON());
}

const rest = new REST().setToken(token);

// Helper function to send webhook notification
async function sendWebhookNotification(embed) {
    if (!premiumWebhookURL) return;
    try {
        await axios.post(premiumWebhookURL, { embeds: [embed.toJSON()] });
    } catch (error) {
        console.error(`Error sending webhook notification: ${error.message}`);
    }
}

// Helper function to send DM
async function sendDMToUser(userID, embed) {
    try {
        const user = await client.users.fetch(userID);
        await user.send({ embeds: [embed] });
    } catch (error) {
        console.error(`Failed to send DM to user ${userID}: ${error.message}`);
    }
}

client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);

        if (!command) {
            console.error(`No command matching ${interaction.commandName} was found.`);
            return interaction.reply({ content: 'Command not found!', ephemeral: true });
        }

        try {
            console.log(`Executing command: ${interaction.commandName} by ${interaction.user.tag}`);
            await command.execute(interaction);
        } catch (error) {
            console.error(`Error executing /${interaction.commandName} in ${interaction.guild.name}: ${error.message}`);
            const replyContent = 'There was an error while executing this command!';
            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({ content: replyContent, ephemeral: true });
                } else {
                    await interaction.reply({ content: replyContent, ephemeral: true });
                }
            } catch (followUpError) {
                console.error(`Error sending error reply for /${interaction.commandName}: ${followUpError.message}`);
            }
        }
    } else if (interaction.isButton()) {
        if (interaction.customId === 'giveaway_enter') {
            try {
                const giveaway = await giveawaySchema.findOne({ messageID: interaction.message.id, active: true });
                if (!giveaway) {
                    return interaction.reply({ content: 'This giveaway is no longer active!', ephemeral: true });
                }

                if (giveaway.entrants.includes(interaction.user.id)) {
                    return interaction.reply({ content: 'You have already entered this giveaway!', ephemeral: true });
                }

                giveaway.entrants.push(interaction.user.id);
                await giveaway.save();
                console.log(`User ${interaction.user.tag} entered giveaway ${giveaway.messageID}`);
                await interaction.reply({ content: 'You have entered the giveaway!', ephemeral: true });
            } catch (error) {
                console.error(`Error handling giveaway entry for ${interaction.user.tag}: ${error.message}`);
                await interaction.reply({ content: 'Failed to enter the giveaway!', ephemeral: true });
            }
        }
    } else if (interaction.isStringSelectMenu() && interaction.customId === 'help_category') {
        try {
            const selectedCategory = interaction.values[0];
            const category = client.helpCategories.find(cat => cat.value === selectedCategory);

            if (!category) {
                return interaction.update({ content: 'Invalid category selected!', embeds: [], components: [], ephemeral: true });
            }

            const embed = new EmbedBuilder()
                .setTitle(`🌟 ${category.name} Commands`)
                .setDescription(
                    `${category.description}\n\n` +
                    ':fire: **Commands**\n' +
                    category.commands.join('\n')
                )
                .setColor('#FF4500')
                .setThumbnail(interaction.client.user.displayAvatarURL())
                .setImage('https://example.com/sparky-boy-banner.png')
                .setFooter({ text: 'Need more help? Join our support server!' })
                .setTimestamp()
                .addFields(
                    {
                        name: ':link: Quick Links',
                        value: `[Support Server](https://discord.gg/your-invite) | [Invite Sparky Boy](https://discord.com/oauth2/authorize?client_id=${botID}&scope=bot+applications.commands&permissions=8)`,
                        inline: false
                    },
                    {
                        name: '💡 Pro Tips',
                        value: '• Unlock premium features with `/owner premium-code` or `/premium redeem`!\n' +
                               '• Use `/music play` to vibe with your favorite tracks!\n' +
                               '• Host epic giveaways with `/giveaway start`!\n' +
                               '• Earn credits with `/vote`',
                        inline: false
                    }
                );

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('help_category')
                .setPlaceholder('Select a category')
                .addOptions(
                    client.helpCategories.map(cat => 
                        new StringSelectMenuOptionBuilder()
                            .setLabel(cat.name)
                            .setValue(cat.value)
                            .setDescription(cat.description)
                            .setDefault(cat.value === selectedCategory)
                    )
                );

            const buttons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setLabel('Invite Sparky Boy')
                        .setStyle(ButtonStyle.Link)
                        .setURL(`https://discord.com/oauth2/authorize?client_id=${botID}&scope=bot+applications.commands&permissions=8`),
                    new ButtonBuilder()
                        .setLabel('Support Server')
                        .setStyle(ButtonStyle.Link)
                        .setURL('https://discord.gg/your-invite')
                );

            const selectRow = new ActionRowBuilder().addComponents(selectMenu);

            console.log(`Displayed ${category.name} help for ${interaction.user.tag} in ${interaction.guild.name}`);
            await interaction.update({ embeds: [embed], components: [selectRow, buttons] });
        } catch (error) {
            console.error(`Error handling help category select in ${interaction.guild.name}: ${error.message}`);
            await interaction.update({ content: 'An error occurred while displaying the category!', embeds: [], components: [], ephemeral: true });
        }
    }
});

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    if (oldMember.premiumSince === null && newMember.premiumSince !== null) {
        try {
            const boostingData = await boostingSchema.findOne({ guildID: newMember.guild.id });
            if (!boostingData || !boostingData.enabled || !boostingData.channelID) return;

            const channel = newMember.guild.channels.cache.get(boostingData.channelID);
            if (!channel) {
                console.error(`Boost channel ${boostingData.channelID} not found in ${newMember.guild.name}`);
                return;
            }

            const premiumData = await premiumSchema.findOne({ guildID: newMember.guild.id });
            const isPremium = premiumData && premiumData.isActive;

            const embed = new EmbedBuilder()
                .setTitle('🚀 New Server Boost!')
                .setDescription(
                    `${newMember.user.tag} just boosted the server! 🎉\n` +
                    (boostingData.description || 'Thank you for supporting our community!')
                )
                .setColor('#FF69B4')
                .setThumbnail(newMember.user.displayAvatarURL())
                .setTimestamp();

            if (isPremium && boostingData.imageURL) {
                embed.setImage(boostingData.imageURL);
            }

            await channel.send({ embeds: [embed] });
            console.log(`Boost announcement sent for ${newMember.user.tag} in ${newMember.guild.name}`);
        } catch (error) {
            console.error(`Error handling boost in ${newMember.guild.name}: ${error.message}`);
        }
    }
});

client.once(Events.ClientReady, async readyClient => {
    try {
        await mongoose.connect(mongoURL, {
            maxPoolSize: 10,
            serverSelectionTimeoutMS: 5000,
            retryWrites: true,
        });
        console.log('Connected to MongoDB');
    } catch (error) {
        console.error(`MongoDB connection error: ${error.message}. Retrying in 5 seconds...`);
        setTimeout(() => client.emit(Events.ClientReady, readyClient), 5000);
        return;
    }

    try {
        if (!botID || !token) {
            throw new Error('botID or token is missing in config.json');
        }
        console.log(`Started refreshing ${commands.length} application (/) commands.`);
        const data = await rest.put(Routes.applicationCommands(botID), { body: commands });
        console.log(`Successfully reloaded ${data.length} application (/) commands`);
    } catch (error) {
        console.error(`Error deploying commands: ${error.message}`);
        if (error.code === 'TOKEN_INVALID') {
            console.error('Invalid bot token. Check config.json and ensure the token is correct.');
        } else if (error.code === 50001) {
            console.error('Bot lacks permission to manage commands. Ensure the bot has the applications.commands scope.');
        } else if (error.code === 429) {
            console.error('Rate limited by Discord API. Retrying in 5 seconds...');
            setTimeout(() => client.emit(Events.ClientReady, readyClient), 5000);
        }
    }

    // Initialize Discord Player events
    client.player.events.on('playerStart', (queue, track) => {
        queue.metadata.channel.send(`Now playing: **${track.title}** by **${track.author}** (${track.source})`);
    });

    client.player.events.on('error', (queue, error) => {
        console.error(`Player error in ${queue.guild.name}: ${error.message}`);
        queue.metadata.channel.send('An error occurred while playing music! Try a different query or source.');
    });

    client.player.events.on('empty', (queue) => {
        queue.metadata.channel.send('Queue is empty, stopping playback.');
    });

    client.player.events.on('playerError', (queue, error) => {
        console.error(`Player connection error in ${queue.guild.name}: ${error.message}`);
        queue.metadata.channel.send('Failed to connect to the audio stream. Please try again.');
    });

    // ASCII art for startup
    const asciiArt = `
    
  ██████  ██▓███   ▄▄▄       ██▀███   ██ ▄█▀ ▄▄▄▄    ▒█████  ▄▄▄█████▓
▒██    ▒ ▓██░  ██▒▒████▄    ▓██ ▒ ██▒ ██▄█▒ ▓█████▄ ▒██▒  ██▒▓  ██▒ ▓▒
░ ▓██▄   ▓██░ ██▓▒▒██  ▀█▄  ▓██ ░▄█ ▒▓███▄░ ▒██▒ ▄██▒██░  ██▒▒ ▓██░ ▒░
  ▒   ██▒▒██▄█▓▒ ▒░██▄▄▄▄██ ▒██▀▀█▄  ▓██ █▄ ▒██░█▀  ▒██   ██░░ ▓██▓ ░ 
▒██████▒▒▒██▒ ░  ░ ▓█   ▓██▒░██▓ ▒██▒▒██▒ █▄░▓█  ▀█▓░ ████▓▒░  ▒██▒ ░ 
▒ ▒▓▒ ▒ ░▒▓▒░ ░  ░ ▒▒   ▓▒█░░ ▒▓ ░▒▓░▒ ▒▒ ▓▒░▒▓███▀▒░ ▒░▒░▒░   ▒ ░░   
░ ░▒  ░ ░░▒ ░       ▒   ▒▒ ░  ░▒ ░ ▒░░ ░▒ ▒░▒░▒   ░   ░ ▒ ▒░     ░    
░  ░  ░  ░░         ░   ▒     ░░   ░ ░ ░░ ░  ░    ░ ░ ░ ░ ▒    ░      
      ░                 ░  ░   ░     ░  ░    ░          ░ ░           
                                                  ░                  

`;
    console.log(asciiArt);
});

client.login(token).catch(error => {
    console.error(`Failed to login: ${error.message}`);
    if (error.code === 'TOKEN_INVALID') {
        console.error('Invalid bot token. Check config.json and ensure the token is correct.');
    }
    process.exit(1);
});