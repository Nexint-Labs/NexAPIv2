const {
    wordFilters
} = require("#preload/db/moderation");

const enableWordFilter = async function (
    guildId,
    word,
    strict,
    channelId = null
) {
    try {
        await wordFilters.upsert({
            guildId,
            word: word.trim().toLowerCase(),
            strict,
            channelId: channelId ?? "global"
        });

        return {
            error: false,
            status: 200,
            title: "Word Filtering",
            desc: "Word filter configured.",
            content: null
        };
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