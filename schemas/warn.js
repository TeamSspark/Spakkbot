const { Schema, model } = require('mongoose');

const warnSchema = new Schema({
    guildID: { type: String, required: true },
    userID: { type: String, required: true },
    warnings: [{
        reason: { type: String, required: true },
        moderatorID: { type: String, required: true },
        timestamp: { type: Date, default: Date.now }
    }]
});

module.exports = model('Warn', warnSchema);