const {
    analytics,
    dailyBotStats,
    hourlyBotStats
} = require("#preload/db/analytics");

const { Transaction } = require("sequelize");
const { log } = require("#functions/core/log.mjs");

const lastRecorded = {};

const recordSnapshot = async function (
    model,
    where,
    stats,
    observedAt,
    transaction
) {
    const [record, created] = await model.findOrCreate({
        where,
        defaults: {
            guilds: stats.guilds,
            members: stats.members,
            observedAt
        },
        transaction
    });

    if (!created && Number(record.observedAt) < observedAt) {
        await record.update({
            guilds: stats.guilds,
            members: stats.members,
            observedAt
        }, {
            transaction
        });
    }
};

const recordBotStats = async function (stats) {
    try {
        const observedAt = stats.updatedAt;
        const now = Date.now();

        if (!Number.isSafeInteger(observedAt)) return false;
        if (observedAt <= 0) return false;
        if (observedAt > now + 30000) return false;
        if (now - observedAt > 120000) return false;

        if (lastRecorded[stats.botId] >= observedAt) {
            return true;
        }

        const day = Math.floor(observedAt / 86400000) * 86400000;
        const hour = Math.floor(observedAt / 3600000) * 3600000;

        await analytics.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async t => {
            await recordSnapshot(
                dailyBotStats,
                {
                    botId: stats.botId,
                    day
                },
                stats,
                observedAt,
                t
            );

            await recordSnapshot(
                hourlyBotStats,
                {
                    botId: stats.botId,
                    hour
                },
                stats,
                observedAt,
                t
            );
        });

        if (!(lastRecorded[stats.botId] >= observedAt)) {
            lastRecorded[stats.botId] = observedAt;
        }

        return true;

    } catch (error) {
        log.error("Failed to record bot statistics.", error);
        return false;
    }
};

module.exports = {
    recordBotStats
};