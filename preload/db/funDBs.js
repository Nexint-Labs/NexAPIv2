
const Sequelize = require('sequelize');

// Fun Database
const fundb = new Sequelize('database', 'user', 'password', {
    host: 'localhost',
    dialect: 'sqlite',
    logging: false,
    storage: 'databases/fundb.sqlite',
});

// Unified action database
const action = fundb.define('action', {
    userId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    actionId: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    type: {
        type: Sequelize.STRING,
        allowNull: false,
    },
    value: {
        type: Sequelize.INTEGER,
    },
}, {
    indexes: [
        {
            name: 'actions_user_target_type_unique',
            unique: true,
            fields: ['userId', 'actionId', 'type'],
        },
    ],
});

module.exports = {
    fundb,
    action,

    async execute() {
        await action.sync();
    },
    async close(){
        await fundb.close();
    }
};
