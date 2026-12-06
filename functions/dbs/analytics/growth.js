const {
    dailyBotStats,
    hourlyBotStats
} = require("#preload/db/analytics");
const {
    getRegisteredBots
} = require("#functions/dbs/analytics/registeredBots");

const { Op } = require("sequelize");
const { log } = require("#functions/core/log.mjs");

const periods = {
    "24h": 24,
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "1y": 365
};

const calculateGrowth = function (start, end) {
    if (start === null || end === null) {
        return {
            change: null,
            percentage: null
        };
    }

    const change = end - start;

    let percentage = null;

    if (start > 0) {
        percentage = (change / start) * 100;
    }

    return {
        change,
        percentage
    };
};

const getGrowth = async function (
    botId = null,
    period = "24h",
    groupBy = "total"
) {
    try {
        let model = dailyBotStats;
        let interval = 86400000;
        let field = "day";
        let resolution = "daily";

        if (period === "24h") {
            model = hourlyBotStats;
            interval = 3600000;
            field = "hour";
            resolution = "hourly";
        }

        const count = periods[period];

        const now = Date.now();
        const end = Math.floor(now / interval) * interval;
        const start = end - ((count - 1) * interval);

        const registeredBots = getRegisteredBots();

        let botIds = registeredBots.map(bot => bot.id);

        if (botId) {
            botIds = [botId];
        }

        const where = {
            [field]: {
                [Op.between]: [start, end]
            },
            botId: {
                [Op.in]: botIds
            }
        };

        const rows = await model.findAll({
            where,
            attributes: [
                "botId",
                field,
                "guilds",
                "members",
                "observedAt"
            ],
            order: [[field, "ASC"]],
            raw: true
        });

        const buckets = {};

        for (const row of rows) {
            const timestamp = Number(row[field]);

            if (!buckets[timestamp]) {
                buckets[timestamp] = {};
            }

            buckets[timestamp][row.botId] = {
                guilds: Number(row.guilds),
                members: Number(row.members),
                observedAt: Number(row.observedAt)
            };
        }

        const history = [];

        for (
            let timestamp = start;
            timestamp <= end;
            timestamp += interval
        ) {
            const records = buckets[timestamp] || {};
            const available = Object.values(records);

            let guilds = null;
            let members = null;

            const complete =
                botIds.length > 0 &&
                available.length === botIds.length;

            if (complete) {
                guilds = 0;
                members = 0;

                for (const record of available) {
                    guilds += record.guilds;
                    members += record.members;
                }
            }

            const point = {
                timestamp,
                guilds,
                members,
                complete,
                reportingBots: available.length,
                expectedBots: botIds.length,
                partial: timestamp === end
            };

            if (groupBy === "bot") {
                point.bots = {};

                for (const id of botIds) {
                    point.bots[id] = records[id] || {
                        guilds: null,
                        members: null,
                        observedAt: null
                    };
                }
            }

            history.push(point);
        }

        const completeHistory = history.filter(
            point => point.complete
        );

        const first = completeHistory[0];
        const last = completeHistory[
            completeHistory.length - 1
        ];

        let guildGrowth = calculateGrowth(null, null);
        let memberGrowth = calculateGrowth(null, null);

        if (completeHistory.length >= 2) {
            guildGrowth = calculateGrowth(
                first.guilds,
                last.guilds
            );

            memberGrowth = calculateGrowth(
                first.members,
                last.members
            );
        }

        return {
            error: false,
            status: 200,
            title: "Growth Statistics",
            desc: "Successfully retrieved growth statistics.",
            content: {
                botId,
                period,
                groupBy,
                resolution,
                interval,
                start,
                end,
                bots: botIds,

                growth: {
                    from: first?.timestamp ?? null,
                    to: last?.timestamp ?? null,
                    guilds: guildGrowth,
                    members: memberGrowth
                },

                history
            }
        };

    } catch (error) {
        log.error(
            "Failed to retrieve bot growth statistics.",
            error
        );

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve growth statistics.",
            content: null
        };
    }
};

module.exports = {
    getGrowth
};