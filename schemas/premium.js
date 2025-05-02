const mongoose = require('mongoose');

const premiumCodeSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true },
    duration: { type: String, required: true }, // e.g., '7d', 'permanent'
    expiresAt: { type: Date, default: null }, // Null for permanent
    createdBy: { type: String, required: true }, // User ID of creator
    targetUser: { type: String, required: true }, // User ID to receive code
    createdAt: { type: Date, default: Date.now },
    redeemed: { type: Boolean, default: false },
    redeemedBy: { type: String, default: null }, // User ID of redeemer
    redeemedAt: { type: Date, default: null },
});

module.exports = mongoose.model('PremiumCode', premiumCodeSchema);