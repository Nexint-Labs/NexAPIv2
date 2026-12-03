const {
    analytics,
    usage,
    userUsage,
    hourlyUsage
} = require("#preload/db/analytics");

const { getOptOut } = require("#functions/dbs/optOut/optOutUser");
const { log } = require("#functions/core/log.mjs");
const { Transaction, Op } = require("sequelize");

/**
 * Records a command invocation.
 * @param {String} botId
 * @param {String} userId
 * @param {String} name
 * @param {String} module
 */
const addUsage = async function (
    botId,
    userId,
    name,
    module = "unclassified"
) {
    try {
        const optedOut = await getOptOut(userId);

        if (optedOut.error) {
            return optedOut;
        }

        if (optedOut.content !== false) {
            return {
                error: false,
                status: 200,
                title: "Analytics",
                desc: "User is opted out of analytics.",
                content: null
            };
        }

        const now = Date.now();
        const hour = Math.floor(now / 3600000) * 3600000;

        await analytics.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async t => {

            // Lifetime usage.
            const [command] = await usage.findOrCreate({
                where: {
                    botId,
                    module
                },
                transaction: t
            });

            // Individual user usage.
            const [user] = await userUsage.findOrCreate({
                where: {
                    botId,
                    userId,
                    module
                },
                defaults: {
                    name,
                    registerDate: now,
                    lastUsed: now
                },
                transaction: t
            });

            // Hourly usage.
            const [hourly] = await hourlyUsage.findOrCreate({
                where: {
                    botId,
                    module,
                    hour
                },
                transaction: t
            });

            await command.increment("value", {
                transaction: t
            });

            await user.increment("value", {
                transaction: t
            });

            await user.update({
                name,
                lastUsed: now
            }, {
                transaction: t
            });

            await hourly.increment("value", {
                transaction: t
            });
        });

        return {
            error: false,
            status: 200,
            title: "Analytics",
            desc: "Successfully recorded command usage.",
            content: null
        };

    } catch (error) {
        log.error("Failed to record command usage.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to record command usage.",
            content: null
        };
    }
};

/**
 * Deletes all identifiable analytics associated with a user.
 * @param {String} userId
 */
const delUserUsage = async function (userId) {
    try {
        const deleted = await userUsage.destroy({
            where: {
                userId
            }
        });

        return {
            error: false,
            status: 200,
            title: "Analytics",
            desc: "Successfully deleted user analytics.",
            content: deleted
        };

    } catch (error) {
        log.error("Failed to delete user analytics.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to delete user analytics.",
            content: null
        };
    }
};

/**
 * Gets command usage analytics.
 * @param {String} botId
 * @param {String} module
 * @returns
 */
const getUsage = async function (botId = null, module = null) {
    try {
        const where = {};

        if (botId) {
            where.botId = botId;
        }

        if (module) {
            where.module = module;
        }

        const now = Date.now();
        const hour = Math.floor(now / 3600000) * 3600000;

        const totalCommands = await usage.sum("value", {
            where
        });

        const totalUsers = await userUsage.count({
            where,
            distinct: true,
            col: "userId"
        });

        const activeUsers = await userUsage.count({
            where: {
                ...where,
                lastUsed: {
                    [Op.gte]: now - (14 * 86400000)
                }
            },
            distinct: true,
            col: "userId"
        });

        const commands24h = await hourlyUsage.sum("value", {
            where: {
                ...where,
                hour: {
                    [Op.between]: [
                        hour - (23 * 3600000),
                        hour
                    ]
                }
            }
        });

        const realCommands = await userUsage.sum("value", {
            where
        });

        return {
            error: false,
            status: 200,
            title: "Analytics",
            desc: "Successfully retrieved analytics.",
            content: {
                botId,
                module,
                totalCommands: totalCommands ?? 0,
                totalUsers,
                activeUsers,
                commands24h: commands24h ?? 0,
                realCommands: realCommands ?? 0
            }
        };
    } catch (error) {
        log.error("A server error has happened while trying to retrieve analytics.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "The server in question has faced a serious server error.",
            content: null
        };
    }
};

module.exports = {
    addUsage,
    delUserUsage,
    getUsage,
    getUserUsage
};