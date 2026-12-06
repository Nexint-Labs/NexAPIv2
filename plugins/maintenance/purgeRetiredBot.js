const { log } = require("#functions/core/log.mjs");

const {
    guildDB,
    guilds,
    guildEvents
} = require("#preload/db/guilds");

const botId = "1566670464124854373";

module.exports = {
    async execute() {
        try {
            await guildDB.transaction(async transaction => {
                const records = await guilds.destroy({
                    where: { botId },
                    transaction
                });

                const events = await guildEvents.destroy({
                    where: { botId },
                    transaction
                });

                log.info(
                    `Retired bot cleanup: ${records} guild records and ${events} events deleted.`
                );
            });
        } catch (error) {
            log.error("Retired bot cleanup failed.", error);
        }
    }
};