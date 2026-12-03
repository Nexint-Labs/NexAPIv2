const Sequelize = require('sequelize');

const blacklistDB = new Sequelize('database', 'user', 'password', {
    host: 'localhost',
    dialect: 'sqlite',
    logging: false,
    storage: 'databases/blacklist.sqlite',
});

const blacklist = blacklistDB.define('blacklist', {
    user: {
        type: Sequelize.STRING,
    },
    userid: {
        type: Sequelize.STRING,
        unique: true,
    },
    timeStamp: {
        type: Sequelize.STRING,
    },
});

module.exports = {
    blacklistDB,
    blacklist,

    async execute() {
        await blacklist.sync();
    },

    async close() {
        await blacklistDB.close();
    }
};