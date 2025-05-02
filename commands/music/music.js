const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { useMainPlayer } = require('discord-player');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('music')
        .setDescription('Music commands for playing and controlling tracks')
        .addSubcommand(subcommand =>
            subcommand
                .setName('play')
                .setDescription('Play a song or playlist')
                .addStringOption(option =>
                    option
                        .setName('query')
                        .setDescription('Song name or URL (YouTube, Spotify, SoundCloud)')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('pause')
                .setDescription('Pause the current track')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('resume')
                .setDescription('Resume the paused track')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('skip')
                .setDescription('Skip the current track')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('stop')
                .setDescription('Stop playback and clear the queue')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('nowplaying')
                .setDescription('Show the currently playing track')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('volume')
                .setDescription('Set the volume (0-200%)')
                .addIntegerOption(option =>
                    option
                        .setName('percentage')
                        .setDescription('Volume percentage (0-200)')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(200)
                )
                .addBooleanOption(option =>
                    option
                        .setName('ignoredecrementer')
                        .setDescription('Ignore the volume decrementer?')
                        .setRequired(true)
                )
        ),
    async execute(interaction) {
        const player = useMainPlayer();
        const subcommand = interaction.options.getSubcommand();
        const voiceChannel = interaction.member.voice.channel;

        // Check if user is in a voice channel
        if (!voiceChannel && subcommand !== 'nowplaying') {
            return interaction.reply({ content: 'You need to be in a voice channel to use this command!', ephemeral: true });
        }

        // Get or create queue
        const queue = player.nodes.get(interaction.guildId);
        if (!queue && subcommand !== 'play') {
            return interaction.reply({ content: 'No music is currently playing!', ephemeral: true });
        }

        try {
            await interaction.deferReply();

            if (subcommand === 'play') {
                const query = interaction.options.getString('query');
                const searchResult = await player.search(query, {
                    requestedBy: interaction.user,
                    searchEngine: 'auto'
                });

                if (!searchResult.hasTracks()) {
                    return interaction.followUp({ content: `No results found for "${query}"! Try a different query or URL.`, ephemeral: true });
                }

                const queue = player.nodes.create(interaction.guild, {
                    metadata: {
                        channel: interaction.channel
                    },
                    leaveOnEnd: true,
                    leaveOnEmpty: true,
                    leaveOnEmptyCooldown: 300000 // 5 minutes
                });

                if (!queue.connection) {
                    await queue.connect(voiceChannel);
                }

                queue.addTrack(searchResult.tracks[0]);
                if (!queue.node.isPlaying()) {
                    await queue.node.play();
                }

                const embed = new EmbedBuilder()
                    .setTitle('Added to Queue')
                    .setDescription(`[${searchResult.tracks[0].title}](${searchResult.tracks[0].url})`)
                    .setThumbnail(searchResult.tracks[0].thumbnail)
                    .setAuthor({ name: searchResult.tracks[0].author })
                    .setColor('#00FF00')
                    .addFields(
                        { name: 'Duration', value: searchResult.tracks[0].duration, inline: true },
                        { name: 'Requested by', value: interaction.user.tag, inline: true },
                        { name: 'Source', value: searchResult.tracks[0].source, inline: true }
                    );

                return interaction.followUp({ embeds: [embed] });
            }

            if (subcommand === 'pause') {
                if (queue.node.isPaused()) {
                    return interaction.followUp({ content: 'Music is already paused!', ephemeral: true });
                }
                queue.node.pause();
                return interaction.followUp({ content: 'Music paused!' });
            }

            if (subcommand === 'resume') {
                if (!queue.node.isPaused()) {
                    return interaction.followUp({ content: 'Music is already playing!', ephemeral: true });
                }
                queue.node.resume();
                return interaction.followUp({ content: 'Music resumed!' });
            }

            if (subcommand === 'skip') {
                const currentTrack = queue.currentTrack;
                queue.node.skip();
                return interaction.followUp({ content: `Skipped: ${currentTrack.title}` });
            }

            if (subcommand === 'stop') {
                queue.delete();
                return interaction.followUp({ content: 'Music stopped and queue cleared!' });
            }

            if (subcommand === 'nowplaying') {
                if (!queue || !queue.currentTrack) {
                    return interaction.followUp({ content: 'No music is currently playing!', ephemeral: true });
                }
                const track = queue.currentTrack;
                const embed = new EmbedBuilder()
                    .setTitle('Now Playing')
                    .setDescription(`[${track.title}](${track.url})`)
                    .setThumbnail(track.thumbnail)
                    .setAuthor({ name: track.author })
                    .setColor('#00FF00')
                    .addFields(
                        { name: 'Duration', value: track.duration, inline: true },
                        { name: 'Requested by', value: track.requestedBy.tag, inline: true },
                        { name: 'Volume', value: `${queue.node.volume}%`, inline: true },
                        { name: 'Source', value: track.source, inline: true }
                    );

                return interaction.followUp({ embeds: [embed] });
            }

            if (subcommand === 'volume') {
                const percentage = interaction.options.getInteger('percentage');
                const ignoreDecrementer = interaction.options.getBoolean('ignoredecrementer');

                if (!ignoreDecrementer && percentage > 100) {
                    return interaction.followUp({ content: 'Volume cannot exceed 100% unless ignoredecrementer is true!', ephemeral: true });
                }

                queue.node.setVolume(percentage);
                return interaction.followUp({ content: `Volume set to ${percentage}%` });
            }
        } catch (error) {
            console.error(`Error executing /music ${subcommand} in ${interaction.guild.name}: ${error.message}`);
            return interaction.followUp({ content: 'An error occurred while executing this command!', ephemeral: true });
        }
    },
};