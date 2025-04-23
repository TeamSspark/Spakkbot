const mongoose = require('mongoose');

const GuildSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    premium: {
        type: Boolean,
        default: false
    },
    welcome: {
        enabled: {
            type: Boolean,
            default: false
        },
        channelId: {
            type: String,
            default: null
        },
        message: {
            type: String,
            default: 'Welcome {user} to {server}! You are member #{count}.'
        },
        dmEnabled: {
            type: Boolean,
            default: false
        },
        dmMessage: {
            type: String,
            default: 'Welcome to {server}! We hope you enjoy your stay!'
        },
        imageEnabled: {
            type: Boolean,
            default: false
        },
        imageUrl: {
            type: String,
            default: null
        }
    },
    farewell: {
        enabled: {
            type: Boolean,
            default: false
        },
        channelId: {
            type: String,
            default: null
        },
        message: {
            type: String,
            default: 'Goodbye {user}! We will miss you!'
        },
        imageEnabled: {
            type: Boolean,
            default: false
        },
        imageUrl: {
            type: String,
            default: null
        }
    }
}, { timestamps: true });

module.exports = mongoose.model('Guild', GuildSchema);
