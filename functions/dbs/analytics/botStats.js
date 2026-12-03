const {
    analytics,
    dailyBotStats
} = require("#preload/db/analytics");

const { Transaction } = require("sequelize");
const { log } = require("#functions/core/log.mjs");

const lastRecorded = {};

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

        await analytics.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async t => {
            const [record, created] = await dailyBotStats.findOrCreate({
                where: {
                    botId: stats.botId,
                    day
                },
                defaults: {
                    guilds: stats.guilds,
                    members: stats.members,
                    observedAt
                },
                transaction: t
            });

            if (!created && Number(record.observedAt) < observedAt) {
                await record.update({
                    guilds: stats.guilds,
                    members: stats.members,
                    observedAt
                }, {
                    transaction: t
                });
            }
        });

        if (!(lastRecorded[stats.botId] >= observedAt)) {
            lastRecorded[stats.botId] = observedAt;
        }

        return true;

    } catch (error) {
        log.error("Failed to record daily bot statistics.", error);
        return false;
    }
};

module.exports = {
    recordBotStats
};