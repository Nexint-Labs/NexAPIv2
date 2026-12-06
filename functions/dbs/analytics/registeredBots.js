const {
    getServices
} = require("#functions/api/serviceRegistry");

const getRegisteredBots = function () {
    const bots = [];

    for (const service of getServices()) {
        const discord = service.discord;

        if (!discord) continue;

        if (
            typeof discord.botId !== "string" ||
            !/^\d{17,20}$/.test(discord.botId)
        ) {
            continue;
        }

        if (service.analyticsEnabled === false) continue;

        const existing = bots.find(bot =>
            bot.id === discord.botId
        );

        if (existing) continue;

        bots.push({
            id: discord.botId,
            name: service.name,
            color: discord.color ?? "#929baa"
        });
    }

    return bots;
};

module.exports = {
    getRegisteredBots
};