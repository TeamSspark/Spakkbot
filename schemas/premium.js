const mongoose = require('mongoose');

const premiumSchema = new mongoose.Schema({
    guildID: {
        type: String,
        required: true
    },
    isActive: {
        type: Boolean,
        default: false
    },
    grantedBy: {
        type: String,
        required: false
    },
    redeemedBy: {
        type: String,
        required: false
    },
    expiresAt: {
        type: Date,
        required: false
    }
}, { timestamps: true });

module.exports = mongoose.model('Premium', premiumSchema);