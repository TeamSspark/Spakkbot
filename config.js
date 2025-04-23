module.exports = {
    // MongoDB connection URI
    mongoURI: process.env.MONGODB_URI || 'mongodb://localhost:27017/welcomebot',
    
    // Bot owner IDs (for premium commands)
    ownerIDs: process.env.OWNER_IDS ? process.env.OWNER_IDS.split(',') : [],
    
    // Default embed colors
    colors: {
        primary: '#5865F2',
        success: '#57F287',
        error: '#ED4245',
        warning: '#FEE75C',
        info: '#5865F2'
    },
    
    // Default welcome message
    defaultWelcomeMessage: 'Welcome {user} to {server}! You are member #{count}.',
    
    // Default welcome DM message
    defaultWelcomeDM: 'Welcome to {server}! We hope you enjoy your stay!',
    
    // Default farewell message
    defaultFarewellMessage: 'Goodbye {user}! We will miss you!',
    
    // Default welcome image URL (for premium servers)
    defaultWelcomeImage: 'https://example.com/welcome.png',
    
    // Default farewell image URL (for premium servers)
    defaultFarewellImage: 'https://example.com/farewell.png',
    
    // Command cooldowns in seconds
    cooldowns: {
        welcome: 5,
        farewell: 5,
        moderation: 3
    }
};
