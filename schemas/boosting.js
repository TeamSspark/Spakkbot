const mongoose = require('mongoose');

const boostingSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    channelID: { type: String, default: null },
    description: { type: String, default: null },
    imageURL: { type: String, default: null }
});

module.exports = mongoose.model('Boosting', boostingSchema);