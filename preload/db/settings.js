const Sequelize = require('sequelize');

const settingsDB = new Sequelize('database', 'user', 'password', {
    host: 'localhost',
    dialect: 'sqlite',
    logging: false,
    storage: 'databases/settings.sqlite',
});

const userSettings = settingsDB.define('userSettings', {
    userId: {
        type: Sequelize.STRING,
        primaryKey: true,
        allowNull: false,
    },
    settings: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: {},
    },
});

module.exports = {
    settingsDB,
    userSettings,

    async execute() {
        await userSettings.sync();
    },

    async close() {
        await settingsDB.close();
    }
};