const mongoose = require('mongoose');

const triggerSchema = new mongoose.Schema({
    guildID: {
        type: String,
        required: true,
    },
    name: {
        type: String,
        required: true,
    },
    response: {
        type: String,
        required: true,
    },
    type: {
        type: String,
        enum: ['text', 'embed'],
        default: 'text', // Default to 'text' to prevent 'undefined'
    },
    caseSensitive: {
        type: Boolean,
        default: false,
    },
    exactMatch: {
        type: Boolean,
        default: false,
    },
    isRegex: {
        type: Boolean,
        default: false,
    },
    createdBy: {
        type: String,
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Trigger', triggerSchema);