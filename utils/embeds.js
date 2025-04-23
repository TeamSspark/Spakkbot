const { EmbedBuilder } = require('discord.js');
const { colors } = require('../config');

/**
 * Creates a welcome embed with an image (premium feature)
 * @param {GuildMember} member - The member who joined
 * @param {string} message - The welcome message
 * @param {string} imageUrl - The URL of the welcome image
 * @returns {EmbedBuilder} - The welcome embed
 */
function createWelcomeEmbed(member, message, imageUrl) {
    return new EmbedBuilder()
        .setColor(colors.success)
        .setTitle(`Welcome to ${member.guild.name}!`)
        .setDescription(message)
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
        .setImage(imageUrl)
        .setFooter({ text: `Member #${member.guild.memberCount}` })
        .setTimestamp();
}

/**
 * Creates a farewell embed with an image (premium feature)
 * @param {GuildMember} member - The member who left
 * @param {string} message - The farewell message
 * @param {string} imageUrl - The URL of the farewell image
 * @returns {EmbedBuilder} - The farewell embed
 */
function createFarewellEmbed(member, message, imageUrl) {
    return new EmbedBuilder()
        .setColor(colors.error)
        .setTitle(`Member Left`)
        .setDescription(message)
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
        .setImage(imageUrl)
        .setFooter({ text: `Members: ${member.guild.memberCount}` })
        .setTimestamp();
}

/**
 * Creates an error embed
 * @param {string} message - The error message
 * @returns {EmbedBuilder} - The error embed
 */
function createErrorEmbed(message) {
    return new EmbedBuilder()
        .setColor(colors.error)
        .setTitle('Error')
        .setDescription(message)
        .setTimestamp();
}

/**
 * Creates a success embed
 * @param {string} message - The success message
 * @returns {EmbedBuilder} - The success embed
 */
function createSuccessEmbed(message) {
    return new EmbedBuilder()
        .setColor(colors.success)
        .setTitle('Success')
        .setDescription(message)
        .setTimestamp();
}

module.exports = {
    createWelcomeEmbed,
    createFarewellEmbed,
    createErrorEmbed,
    createSuccessEmbed
};
