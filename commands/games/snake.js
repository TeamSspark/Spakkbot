const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('snake')
        .setDescription('Play a text-based Snake game'),
    async execute(interaction) {
        const width = 10;
        const height = 10;
        let snake = [{ x: 5, y: 5 }];
        let food = { x: Math.floor(Math.random() * width), y: Math.floor(Math.random() * height) };
        let direction = 'right';
        let score = 0;
        let gameOver = false;

        const renderBoard = () => {
            let board = '';
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    if (snake.some(segment => segment.x === x && segment.y === y)) {
                        board += '🐍';
                    } else if (food.x === x && food.y === y) {
                        board += '🍎';
                    } else {
                        board += '⬛';
                    }
                }
                board += '\n';
            }
            return board;
        };

        const updateGame = (newDirection) => {
            if (
                (newDirection === 'up' && direction === 'down') ||
                (newDirection === 'down' && direction === 'up') ||
                (newDirection === 'left' && direction === 'right') ||
                (newDirection === 'right' && direction === 'left')
            ) return;

            direction = newDirection;
            const head = { ...snake[0] };

            if (direction === 'up') head.y--;
            if (direction === 'down') head.y++;
            if (direction === 'left') head.x--;
            if (direction === 'right') head.x++;

            if (head.x < 0 || head.x >= width || head.y < 0 || head.y >= height || snake.some(segment => segment.x === head.x && segment.y === head.y)) {
                gameOver = true;
                return;
            }

            snake.unshift(head);

            if (head.x === food.x && head.y === food.y) {
                score++;
                food = { x: Math.floor(Math.random() * width), y: Math.floor(Math.random() * height) };
            } else {
                snake.pop();
            }
        };

        const embed = new EmbedBuilder()
            .setColor('#00ff00')
            .setTitle('🐍 Snake Game')
            .setDescription(`Score: ${score}\n${renderBoard()}`)
            .setFooter({ text: `Use buttons to move | Player: ${interaction.user.tag}` });

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('up').setEmoji('⬆️').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('down').setEmoji('⬇️').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('left').setEmoji('⬅️').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('right').setEmoji('➡️').setStyle(ButtonStyle.Primary)
        );

        await interaction.reply({ embeds: [embed], components: [buttons] });

        const filter = i => i.user.id === interaction.user.id && ['up', 'down', 'left', 'right'].includes(i.customId);
        const collector = interaction.channel.createMessageComponentCollector({ filter, time: 60000 });

        collector.on('collect', async i => {
            if (gameOver) return;

            updateGame(i.customId);

            if (gameOver) {
                embed.setDescription(`Game Over! Final Score: ${score}\n${renderBoard()}`);
                await i.update({ embeds: [embed], components: [] });
                collector.stop();
                return;
            }

            embed.setDescription(`Score: ${score}\n${renderBoard()}`);
            await i.update({ embeds: [embed], components: [buttons] });
        });

        collector.on('end', async () => {
            if (!gameOver) {
                embed.setDescription(`Time’s up! Final Score: ${score}\n${renderBoard()}`);
                await interaction.editReply({ embeds: [embed], components: [] });
            }
        });
    },
};