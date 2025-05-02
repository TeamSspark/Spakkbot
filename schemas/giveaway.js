const mongoose = require('mongoose');

const giveawaySchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    channelID: { type: String, required: true },
    messageID: { type: String, required: true, unique: true },
    endTime: { type: Date, required: true },
    winners: { type: Number, required: true },
    prize: { type: String, required: true },
    entrants: [{ type: String }],
    active: { type: Boolean, default: true },
});

module.exports = mongoose.model('Giveaway', giveawaySchema);