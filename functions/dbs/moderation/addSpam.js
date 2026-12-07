const {
    spamProtection
} = require("#preload/db/moderation");

const createSpam = async function (
    guildId,
    settings
) {
    try {
        await spamProtection.upsert({
            guildId,
            log: settings.log,
            delete: settings.delete,
            warn: settings.warn,
            window: settings.window
        });

        return {
            error: false,
            status: 200,
            title: "Spam Protection",
            desc: "Spam protection configured.",
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Spam Protection",
            desc: "Failed to configure spam protection. " + error.name,
            content: null
        };
    }
};

const deleteSpam = async function (guildId) {
    try {
        await spamProtection.destroy({
            where: { guildId }
        });

        return {
            error: false,
            status: 200,
            title: "Spam Protection",
            desc: "Spam protection disabled.",
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Spam Protection",
            desc: "Failed to disable spam protection. " + error.name,
            content: null
        };
    }
};

module.exports = {
    createSpam,
    deleteSpam
};