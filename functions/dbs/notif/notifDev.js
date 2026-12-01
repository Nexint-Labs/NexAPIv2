const { log } = require("#functions/core/log.mjs");
const { notifyDB, devNotify } = require("#preload/db/notif");

/**
 * Adds a developer notification.
 */
const addDevNotif = async function (type, title, content) {
    try {
        const result = await notifyDB.transaction(async t => {
            return await devNotify.create({
                type: type,
                title: title,
                content: content,
                date: Date.now()
            }, {
                transaction: t
            });
        });

        return {
            error: false,
            status: 201,
            title: "Notification Created",
            desc: "The developer notification has been created.",
            content: result
        };
    } catch (error) {
        log.error("Failed to create developer notification.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to create developer notification.",
            content: null
        };
    }
};

/**
 * Gets all developer notifications.
 */
const getDevNotifs = async function () {
    try {
        const result = await devNotify.findAll({
            order: [
                ['date', 'DESC']
            ]
        });

        return {
            error: false,
            status: 200,
            title: "Developer Notifications",
            desc: "All developer notifications.",
            content: result
        };
    } catch (error) {
        log.error("Failed to query developer notifications.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to query developer notifications.",
            content: null
        };
    }
};

/**
 * Deletes a developer notification.
 */
const delDevNotif = async function (id) {
    try {
        const result = await notifyDB.transaction(async t => {
            return await devNotify.destroy({
                where: {
                    id: id
                },
                transaction: t
            });
        });

        if (!result) {
            return {
                error: true,
                status: 404,
                title: "Notification Not Found",
                desc: `Notification ${id} does not exist.`,
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Notification Deleted",
            desc: `Notification ${id} has been deleted.`,
            content: {
                id: id
            }
        };
    } catch (error) {
        log.error("Failed to delete developer notification.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to delete developer notification.",
            content: null
        };
    }
};

module.exports = {
    addDevNotif,
    getDevNotifs,
    delDevNotif
};