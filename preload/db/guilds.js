const Sequelize = require("sequelize");

const guildDB = new Sequelize("database", "user", "password", {
    host: "localhost",
    dialect: "sqlite",
    logging: false,
    storage: "databases/guilds.sqlite"
});

const guilds = guildDB.define("guilds", {
    botId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    guildId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    name: {
        type: Sequelize.STRING,
        allowNull: false
    },
    icon: {
        type: Sequelize.STRING,
        allowNull: true
    },
    memberCount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    joinedAt: {
        type: Sequelize.BIGINT,
        allowNull: true
    },
    leftAt: {
        type: Sequelize.BIGINT,
        allowNull: true
    },
    lastSeen: {
        type: Sequelize.BIGINT,
        allowNull: false
    },
    active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    indexes: [
        {
            unique: true,
            fields: ["botId", "guildId"]
        },
        {
            fields: ["botId", "active"]
        }
    ]
});

const guildEvents = guildDB.define("guildEvents", {
    botId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    guildId: {
        type: Sequelize.STRING,
        allowNull: false
    },
    guildName: {
        type: Sequelize.STRING,
        allowNull: false
    },
    memberCount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    type: {
        type: Sequelize.STRING,
        allowNull: false
    },
    timestamp: {
        type: Sequelize.BIGINT,
        allowNull: false
    }
}, {
    indexes: [
        {
            fields: ["botId", "timestamp"]
        },
        {
            fields: ["guildId", "timestamp"]
        }
    ]
});

module.exports = {
    guildDB,
    guilds,
    guildEvents,

    async execute() {
        await guilds.sync();
        await guildEvents.sync();
    },

    async close() {
        await guildDB.close();
    }
};