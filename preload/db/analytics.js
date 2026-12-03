const Sequelize = require('sequelize');

const analytics = new Sequelize('database', 'user', 'password', {
    host: 'localhost',
    dialect: 'sqlite',
    logging: false,
    storage: 'databases/analytics.sqlite',
});

// Lifetime command usage per bot and module.
const usage = analytics.define('usage', {
    botId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    module: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'unclassified',
    },
    value: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
    },
}, {
    indexes: [
        {
            unique: true,
            fields: ['botId', 'module'],
        },
    ],
});

// Individual user usage per bot and module.
const userUsage = analytics.define('userUsage', {
    botId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    userId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    module: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'unclassified',
    },
    name: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    value: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
    },
    registerDate: {
        type: Sequelize.BIGINT,
        allowNull: false,
    },
    lastUsed: {
        type: Sequelize.BIGINT,
        allowNull: false,
    },
}, {
    indexes: [
        {
            unique: true,
            fields: ['botId', 'module', 'userId'],
        },
        {
            fields: ['userId'],
        },
        {
            fields: ['botId', 'lastUsed'],
        },
    ],
});

// Hourly aggregated command usage.
const hourlyUsage = analytics.define('hourlyUsage', {
    botId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    module: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'unclassified',
    },
    hour: {
        type: Sequelize.BIGINT,
        allowNull: false,
    },
    value: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
    },
}, {
    indexes: [
        {
            unique: true,
            fields: ['botId', 'module', 'hour'],
        },
        {
            fields: ['hour'],
        },
    ],
});

module.exports = {
    analytics,
    usage,
    userUsage,
    hourlyUsage,

    async execute() {
        await usage.sync();
        await userUsage.sync();
        await hourlyUsage.sync();
    },

    async close() {
        await analytics.close();
    }
};