const Sequelize = require('sequelize');

const advertDB = new Sequelize('database', 'user', 'password', {
    host: 'localhost',
    dialect: 'sqlite',
    logging: false,
    storage: 'databases/advert.sqlite',
});

const advert = advertDB.define('advert', {
    name: {
        type: Sequelize.STRING,
        unique: true,
    },
});

module.exports = {
    advertDB,
    advert,

    async execute() {
        await advert.sync();
    },

    async close() {
        await advertDB.close();
    }
};