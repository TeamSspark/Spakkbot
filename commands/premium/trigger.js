const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const premiumSchema = require('../../schemas/premium');
const triggerSchema = require('../../schemas/trigger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('trigger')
        .setDescription('Manage advanced trigger responses (Premium only, requires Manage Server)')
        .addSubcommand(subcommand =>
            subcommand
                .setName('add')
                .setDescription('Add a new trigger response')
                .addStringOption(option =>
                    option.setName('name')
                        .setDescription('The trigger word or phrase (supports regex with /pattern/)')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('response')
                        .setDescription('The response to send when triggered')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('type')
                        .setDescription('Response type')
                        .addChoices(
                            { name: 'Text', value: 'text' },
                            { name: 'Embed', value: 'embed' }
                        )
                        .setRequired(true))
                .addBooleanOption(option =>
                    option.setName('case_sensitive')
                        .setDescription('Whether the trigger is case sensitive (default: false)'))
                .addBooleanOption(option =>
                    option.setName('exact_match')
                        .setDescription('Require exact match (default: false)')))
        .addSubcommand(subcommand =>
            subcommand
                .setName('delete')
                .setDescription('Delete a trigger')
                .addStringOption(option =>
                    option.setName('name')
                        .setDescription('The trigger word or phrase to delete')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('list')
                .setDescription('List all triggers for this server')),
    async execute(interaction) {
        try {
            // Check permissions
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
                return interaction.reply({ 
                    content: '❌ You need Manage Server permissions to use this command!', 
                    ephemeral: true 
                });
            }

            // Check premium status
            const premiumData = await premiumSchema.findOne({ guildID: interaction.guild.id });
            if (!premiumData || !premiumData.isActive) {
                return interaction.reply({ 
                    content: '❌ This server requires an active premium subscription!', 
                    ephemeral: true 
                });
            }

            const subcommand = interaction.options.getSubcommand();

            if (subcommand === 'add') {
                const name = interaction.options.getString('name');
                const response = interaction.options.getString('response');
                const type = interaction.options.getString('type');
                const caseSensitive = interaction.options.getBoolean('case_sensitive') ?? false;
                const exactMatch = interaction.options.getBoolean('exact_match') ?? false;

                // Validate trigger name
                const isRegex = name.startsWith('/') && name.endsWith('/');
                if (isRegex) {
                    try {
                        new RegExp(name.slice(1, -1));
                    } catch (e) {
                        return interaction.reply({ 
                            content: '❌ Invalid regex pattern!', 
                            ephemeral: true 
                        });
                    }
                }

                // Check for existing trigger
                const existingTrigger = await triggerSchema.findOne({ 
                    guildID: interaction.guild.id, 
                    name 
                });
                if (existingTrigger) {
                    return interaction.reply({ 
                        content: '❌ A trigger with this name already exists!', 
                        ephemeral: true 
                    });
                }

                await triggerSchema.create({
                    guildID: interaction.guild.id,
                    name,
                    response,
                    type,
                    caseSensitive,
                    exactMatch,
                    isRegex,
                    createdBy: interaction.user.id,
                    createdAt: new Date()
                });

                const embed = new EmbedBuilder()
                    .setColor('#00FF00')
                    .setTitle('✅ Trigger Added')
                    .addFields(
                        { name: 'Trigger', value: name, inline: true },
                        { name: 'Type', value: type, inline: true },
                        { name: 'Case Sensitive', value: caseSensitive.toString(), inline: true },
                        { name: 'Exact Match', value: exactMatch.toString(), inline: true }
                    );

                await interaction.reply({ embeds: [embed], ephemeral: true });

            } else if (subcommand === 'delete') {
                const name = interaction.options.getString('name');
                const result = await triggerSchema.deleteOne({ 
                    guildID: interaction.guild.id, 
                    name 
                });

                if (result.deletedCount === 0) {
                    return interaction.reply({ 
                        content: `❌ No trigger named "${name}" found!`, 
                        ephemeral: true 
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('✅ Trigger Deleted')
                    .setDescription(`Trigger "${name}" has been removed.`);

                await interaction.reply({ embeds: [embed], ephemeral: true });

            } else if (subcommand === 'list') {
                // Migrate old triggers to ensure type is set
                await triggerSchema.updateMany(
                    { guildID: interaction.guild.id, type: { $exists: false } },
                    { $set: { type: 'text' } }
                );

                const triggers = await triggerSchema.find({ guildID: interaction.guild.id });
                if (triggers.length === 0) {
                    return interaction.reply({ 
                        content: '📭 No triggers found for this server!', 
                        ephemeral: true 
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor('#0099FF')
                    .setTitle('📜 Server Triggers')
                    .setDescription(
                        triggers.map(t => 
                            `**${t.name}** (${t.type})\n- Response: ${t.response}\n- Settings: ${t.caseSensitive ? 'Case Sensitive' : 'Case Insensitive'}, ${t.exactMatch ? 'Exact' : 'Partial'}${t.isRegex ? ', Regex' : ''}`
                        ).join('\n\n')
                    )
                    .setFooter({ text: `Total: ${triggers.length} triggers` });

                await interaction.reply({ embeds: [embed], ephemeral: true });
            }
        } catch (error) {
            console.error('Error in trigger command:', error);
            await interaction.reply({ 
                content: '❌ An error occurred while processing the command!', 
                ephemeral: true 
            });
        }
    },
};