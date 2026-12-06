const {
    usage,
    dailyBotStats,
    hourlyPerformance
} = require("#preload/db/analytics");
const {
    getRegisteredBots
} = require("#functions/dbs/analytics/registeredBots");
const {
    getServices
} = require("#functions/api/serviceRegistry");

const { log } = require("#functions/core/log.mjs");

const getAnalyticsBots = async function () {
    try {
        const bots = [];

        const addBot = function (id, name = null, color = null) {
            if (
                typeof id !== "string" ||
                !/^\d{17,20}$/.test(id)
            ) {
                return;
            }

            const existing = bots.find(bot => bot.id === id);

            if (existing) {
                if (name) existing.name = name;
                if (color) existing.color = color;
                return;
            }

            bots.push({
                id,
                name: name ?? id,
                color: color ?? "#929baa"
            });
        };

        const results = await Promise.all([
            usage.findAll({
                attributes: ["botId"],
                group: ["botId"],
                raw: true
            }),
            dailyBotStats.findAll({
                attributes: ["botId"],
                group: ["botId"],
                raw: true
            }),
            hourlyPerformance.findAll({
                attributes: ["botId"],
                group: ["botId"],
                raw: true
            })
        ]);

        for (const rows of results) {
            for (const row of rows) {
                addBot(row.botId);
            }
        }

        for (const service of getServices()) {
            if (!service.discord) continue;

            addBot(
                service.discord.botId,
                service.name,
                service.discord.color
            );
        }

        const registeredBots = getRegisteredBots();

        for (const bot of bots) {
            bot.registered = registeredBots.some(
                entry => entry.id === bot.id
            );
        }

        bots.sort((a, b) =>
            a.name.localeCompare(b.name)
        );

        return {
            error: false,
            status: 200,
            title: "Analytics Bots",
            desc: "Successfully retrieved analytics bots.",
            content: bots
        };
    } catch (error) {
        log.error("Failed to retrieve analytics bots.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve analytics bots.",
            content: null
        };
    }
};

module.exports = {
    getAnalyticsBots
};