const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tic_tac_toe')
        .setDescription('Play Tic-Tac-Toe against the bot'),
    async execute(interaction) {
        let board = Array(9).fill(null);
        let player = 'X';
        let bot = 'O';
        let gameOver = false;
        let winner = null;

        const renderBoard = () => {
            return `${board[0] || '1'} | ${board[1] || '2'} | ${board[2] || '3'}\n` +
                   `---------\n` +
                   `${board[3] || '4'} | ${board[4] || '5'} | ${board[5] || '6'}\n` +
                   `---------\n` +
                   `${board[6] || '7'} | ${board[7] || '8'} | ${board[8] || '9'}`;
        };

        const checkWinner = () => {
            const winConditions = [
                [0, 1, 2], [3, 4, 5], [6, 7, 8],
                [0, 3, 6], [1, 4, 7], [2, 5, 8],
                [0, 4, 8], [2, 4, 6]
            ];
            for (const [a, b, c] of winConditions) {
                if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                    return board[a];
                }
            }
            return board.every(cell => cell) ? 'Draw' : null;
        };

        const botMove = () => {
            const emptyCells = board.map((cell, i) => cell ? null : i).filter(i => i !== null);
            if (emptyCells.length) {
                const randomIndex = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                board[randomIndex] = bot;
            }
        };

        const embed = new EmbedBuilder()
            .setColor('#0000ff')
            .setTitle('❌⭕ Tic-Tac-Toe')
            .setDescription(`Your turn (X)\n\`\`\`${renderBoard()}\`\`\``)
            .setFooter({ text: `Player: ${interaction.user.tag}` });

        const buttons = [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('1').setLabel('1').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('2').setLabel('2').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('3').setLabel('3').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('4').setLabel('4').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('5').setLabel('5').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('6').setLabel('6').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('7').setLabel('7').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('8').setLabel('8').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('9').setLabel('9').setStyle(ButtonStyle.Secondary)
            ),
        ];

        await interaction.reply({ embeds: [embed], components: buttons });

        const filter = i => i.user.id === interaction.user.id && !gameOver;
        const collector = interaction.channel.createMessageComponentCollector({ filter, time: 60000 });

        collector.on('collect', async i => {
            const move = parseInt(i.customId) - 1;

            if (board[move] || gameOver) {
                await i.reply({ content: 'Invalid move!', ephemeral: true });
                return;
            }

            board[move] = player;
            winner = checkWinner();

            if (winner) {
                gameOver = true;
                embed.setDescription(`Game Over! ${winner === 'Draw' ? 'It’s a draw!' : `${winner} wins!`}\n\`\`\`${renderBoard()}\`\`\``);
                await i.update({ embeds: [embed], components: [] });
                collector.stop();
                return;
            }

            botMove();
            winner = checkWinner();

            if (winner) {
                gameOver = true;
                embed.setDescription(`Game Over! ${winner === 'Draw' ? 'It’s a draw!' : `${winner} wins!`}\n\`\`\`${renderBoard()}\`\`\``);
                await i.update({ embeds: [embed], components: [] });
                collector.stop();
                return;
            }

            embed.setDescription(`Your turn (X)\n\`\`\`${renderBoard()}\`\`\``);
            await i.update({ embeds: [embed], components: buttons });
        });

        collector.on('end', async () => {
            if (!gameOver) {
                embed.setDescription(`Time’s up! Game ended.\n\`\`\`${renderBoard()}\`\`\``);
                await interaction.editReply({ embeds: [embed], components: [] });
            }
        });
    },
};