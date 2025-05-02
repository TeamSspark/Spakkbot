const mongoose = require('mongoose');

const creditSchema = new mongoose.Schema({
    userID: {
        type: String,
        required: true
    },
    guildID: {
        type: String,
        required: true
    },
    balance: {
        type: Number,
        default: 0
    },
    votes: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

module.exports = mongoose.model('Credit', creditSchema);