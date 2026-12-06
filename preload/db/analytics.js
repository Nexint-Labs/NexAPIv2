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

// Daily aggregate Discord statistics.
const dailyBotStats = analytics.define('dailyBotStats', {
    botId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    day: {
        type: Sequelize.BIGINT,
        allowNull: false
    },
    guilds: {
        type: Sequelize.INTEGER,
        allowNull: false
    },
    members: {
        type: Sequelize.BIGINT,
        allowNull: false
    },
    observedAt: {
        type: Sequelize.BIGINT,
        allowNull: false
    }
}, {
    indexes: [
        {
            unique: true,
            fields: ['botId', 'day']
        },
        {
            fields: ['day']
        }
    ]
});

// Hourly aggregate command performance.
const createPerformanceModel = function (name) {
    return analytics.define(name, {
        botId: {
            type: Sequelize.STRING,
            allowNull: false
        },
        module: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: 'unclassified'
        },
        hour: {
            type: Sequelize.BIGINT,
            allowNull: false
        },
        executions: {
            type: Sequelize.BIGINT,
            allowNull: false,
            defaultValue: 0
        },
        errors: {
            type: Sequelize.BIGINT,
            allowNull: false,
            defaultValue: 0
        },
        totalDuration: {
            type: Sequelize.BIGINT,
            allowNull: false,
            defaultValue: 0
        },
        minDuration: {
            type: Sequelize.BIGINT,
            allowNull: true
        },
        maxDuration: {
            type: Sequelize.BIGINT,
            allowNull: true
        },
        histogram: {
            type: Sequelize.JSON,
            allowNull: false,
            defaultValue: {}
        }
    }, {
        indexes: [
            {
                unique: true,
                fields: ['botId', 'module', 'hour']
            },
            {
                fields: ['hour']
            }
        ]
    });
};

const hourlyPerformance =
    createPerformanceModel('hourlyPerformance');

const hourlyAcknowledgement =
    createPerformanceModel('hourlyAcknowledgement');

const hourlyResponse =
    createPerformanceModel('hourlyResponse');

const hourlyBotStats = analytics.define('hourlyBotStats', {
    botId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    hour: {
        type: Sequelize.BIGINT,
        allowNull: false
    },
    guilds: {
        type: Sequelize.INTEGER,
        allowNull: false
    },
    members: {
        type: Sequelize.BIGINT,
        allowNull: false
    },
    observedAt: {
        type: Sequelize.BIGINT,
        allowNull: false
    }
}, {
    indexes: [
        {
            unique: true,
            fields: ['botId', 'hour']
        },
        {
            fields: ['hour']
        }
    ]
});

module.exports = {
    analytics,
    usage,
    userUsage,
    hourlyUsage,
    dailyBotStats,
    hourlyPerformance,
    hourlyBotStats,
    hourlyAcknowledgement,
    hourlyResponse,

    async execute() {
        await usage.sync();
        await userUsage.sync();
        await hourlyUsage.sync();
        await dailyBotStats.sync();
        await hourlyPerformance.sync();
        await hourlyBotStats.sync();
        await hourlyAcknowledgement.sync();
        await hourlyResponse.sync();
    },

    async close() {
        await analytics.close();
    }
};