const {
    analytics,
    usage,
    userUsage,
    hourlyUsage
} = require("#preload/db/analytics");

const { getOptOut } = require("#functions/dbs/optOut/optOutUser");
const { log } = require("#functions/core/log.mjs");
const { Transaction, Op } = require("sequelize");
const {
    recordPerformance
} = require("#functions/dbs/analytics/performance");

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
    module = "unclassified",
    duration = null,
    failed = false,
    acknowledgementDuration = null,
    responseDuration = null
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

            if (duration !== null) {
                await recordPerformance(
                    botId,
                    module,
                    hour,
                    duration,
                    failed,
                    t,
                    "execution"
                );
            }

            if (acknowledgementDuration !== null) {
                await recordPerformance(
                    botId,
                    module,
                    hour,
                    acknowledgementDuration,
                    failed,
                    t,
                    "acknowledgement"
                );
            }

            if (responseDuration !== null) {
                await recordPerformance(
                    botId,
                    module,
                    hour,
                    responseDuration,
                    failed,
                    t,
                    "response"
                );
            }

            // Failed executions are measured for performance,
            // but are not counted as completed command usage.
            if (failed) return;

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

/**
 * Gets command usage analytics for a user.
 * @param {String} userId
 * @param {String} botId
 * @param {String} module
 * @returns
 */
const getUserUsage = async function (userId, botId = null, module = null) {
    try {
        const optedOut = await getOptOut(userId);

        if (optedOut.error) {
            return optedOut;
        }

        if (optedOut.content !== false) {
            return {
                error: true,
                status: 403,
                title: "Opted Out",
                desc: `${userId} is opted out.`,
                content: null
            };
        }

        const where = {
            userId
        };

        if (botId) {
            where.botId = botId;
        }

        if (module) {
            where.module = module;
        }

        const user = await userUsage.findOne({
            where,
            order: [
                ["lastUsed", "DESC"]
            ]
        });

        if (!user) {
            return {
                error: true,
                status: 404,
                title: "Not Found",
                desc: `${userId} has no recorded analytics.`,
                content: null
            };
        }

        const value = await userUsage.sum("value", {
            where
        });

        const registerDate = await userUsage.min("registerDate", {
            where
        });

        const lastUsed = await userUsage.max("lastUsed", {
            where
        });

        return {
            error: false,
            status: 200,
            title: "User Analytics",
            desc: "Successfully retrieved user analytics.",
            content: {
                userId,
                botId,
                module,
                name: user.name,
                value: value ?? 0,
                registerDate,
                lastUsed
            }
        };
    } catch (error) {
        log.error("A server error has happened while trying to retrieve user analytics.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "The server in question has faced a serious server error.",
            content: null
        };
    }
};

/**
 * Gets historical command usage.
 * @param {String} botId
 * @param {String} module
 * @param {String} period
 * @returns
 */
const getUsageHistory = async function (botId = null, module = null, period = "24h", groupBy = "total") {
    try {
        const where = {};

        if (botId) {
            where.botId = botId;
        }

        if (module) {
            where.module = module;
        }

        if (!["total", "module", "bot"].includes(groupBy)) {
            return {
                error: true,
                status: 400,
                title: "Malformed Request",
                desc: "Invalid analytics grouping.",
                content: null
            };
        }

        const now = Date.now();

        let interval = 3600000;
        let length = 24;

        switch (period) {
            case "24h":
                break;

            case "7d":
                interval = 86400000;
                length = 7;
                break;

            case "30d":
                interval = 86400000;
                length = 30;
                break;

            default:
                return {
                    error: true,
                    status: 400,
                    title: "Malformed Request",
                    desc: "Invalid analytics period.",
                    content: null
                };
        }

        const end = Math.floor(now / interval) * interval;
        const start = end - ((length - 1) * interval);

        const rows = await hourlyUsage.findAll({
            where: {
                ...where,
                hour: {
                    [Op.between]: [start, now]
                }
            },
            attributes: [
                "botId",
                "module",
                "hour",
                "value"
            ],
            raw: true
        });

        const createHistory = function () {
            const history = [];

            for (let i = 0; i < length; i++) {
                history.push({
                    date: start + (i * interval),
                    value: 0
                });
            }

            return history;
        };

        const history = createHistory();
        const series = [];

        for (const row of rows) {
            const index = Math.floor(
                (Number(row.hour) - start) / interval
            );

            if (index < 0 || index >= length) {
                continue;
            }

            const value = Number(row.value);

            history[index].value += value;

            if (groupBy === "total") {
                continue;
            }

            let key;

            if (groupBy === "bot") {
                key = row.botId;
            } else {
                key = row.module;
            }

            let current = series.find(
                entry => entry.key === key
            );

            if (!current) {
                current = {
                    key,
                    total: 0,
                    history: createHistory()
                };

                series.push(current);
            }

            current.history[index].value += value;
            current.total += value;
        }

        series.sort((a, b) => b.total - a.total);

        return {
            error: false,
            status: 200,
            title: "Analytics History",
            desc: "Successfully retrieved analytics history.",
            content: {
                botId,
                module,
                period,
                interval,
                groupBy,
                history,
                series
            }
        };
    } catch (error) {
        log.error(
            "Failed to retrieve analytics history.",
            error
        );

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve analytics history.",
            content: null
        };
    }
};

/**
 * Gets command usage per module.
 * @param {String} botId
 * @returns
 */
const getModuleUsage = async function (botId = null) {
    try {
        const where = {};

        if (botId) {
            where.botId = botId;
        }

        const rows = await usage.findAll({
            where,
            attributes: ["module", "value"],
            raw: true
        });

        const modules = [];
        let total = 0;

        for (const row of rows) {
            let current = modules.find(
                entry => entry.module === row.module
            );

            if (!current) {
                current = {
                    module: row.module,
                    value: 0
                };

                modules.push(current);
            }

            current.value += Number(row.value);
            total += Number(row.value);
        }

        modules.sort((a, b) => b.value - a.value);

        return {
            error: false,
            status: 200,
            title: "Module Analytics",
            desc: "Successfully retrieved module analytics.",
            content: {
                botId,
                total,
                modules
            }
        };
    } catch (error) {
        log.error(
            "Failed to retrieve module analytics.",
            error
        );

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve module analytics.",
            content: null
        };
    }
};

module.exports = {
    addUsage,
    delUserUsage,
    getUsage,
    getUserUsage,
    getUsageHistory,
    getModuleUsage
};