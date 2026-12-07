const {
    modv2,
    wordFilters
} = require("#preload/db/moderation");

const { Transaction } = require("sequelize");

const MAX_WORD_FILTERS = 100;

const enableWordFilter = async function (
    guildId,
    word,
    strict,
    channelId = null
) {
    try {
        const settings = {
            guildId,
            word: word.trim().toLowerCase(),
            channelId: channelId ?? "global"
        };

        return await modv2.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async transaction => {

            const existing = await wordFilters.findOne({
                where: settings,
                transaction
            });

            // Only enforce the limit for new rules.
            if (!existing) {
                const count = await wordFilters.count({
                    where: { guildId },
                    transaction
                });

                if (count >= MAX_WORD_FILTERS) {
                    return {
                        error: true,
                        status: 409,
                        title: "Word Filtering",
                        desc: `You can configure a maximum of ${MAX_WORD_FILTERS} custom word filters per server.`,
                        content: null
                    };
                }
            }

            await wordFilters.upsert({
                ...settings,
                strict
            }, {
                transaction
            });

            return {
                error: false,
                status: 200,
                title: "Word Filtering",
                desc: "Word filter configured.",
                content: null
            };
        });

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Word Filtering",
            desc: "Failed to configure word filter. " + error.name,
            content: null
        };
    }
};

const disableWordFilter = async function (
    guildId,
    word,
    channelId = null
) {
    try {
        const count = await wordFilters.destroy({
            where: {
                guildId,
                word: word.trim().toLowerCase(),
                channelId: channelId ?? "global"
            }
        });

        return {
            error: false,
            status: 200,
            title: "Word Filtering",
            desc: count
                ? "Word filter removed."
                : "Word filter does not exist.",
            content: null
        };
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Word Filtering",
            desc: "Failed to remove word filter. " + error.name,
            content: null
        };
    }
};

module.exports = {
    enableWordFilter,
    disableWordFilter
};