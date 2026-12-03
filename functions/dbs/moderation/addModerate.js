const { moderation } = require("#preload/db/moderation");

const allowModeration = async function (guildId, category) {
    try {
        const rowCount = await moderation.destroy({
            where: {
                guildId,
                category,
            }
        });

        if (!rowCount) {
            return {
                error: false,
                status: 200,
                title: "Moderation",
                desc: `${category} are already allowed for this server.`,
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Moderation",
            desc: `${category} are now allowed for this server.`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation",
            desc: "An unspecified error has occurred. " + error.name,
            content: null
        };
    }
};

const denyModeration = async function (guildId, category) {
    try {
        await moderation.create({
            guildId,
            category,
        });

        return {
            error: false,
            status: 200,
            title: "Moderation",
            desc: `${category} have been blocked for this server.`,
            content: null
        };

    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return {
                error: false,
                status: 200,
                title: "Moderation",
                desc: `${category} have already been blocked for this server.`,
                content: null
            };
        }

        return {
            error: true,
            status: 500,
            title: "Moderation",
            desc: "An unspecified error has occurred. " + error.name,
            content: null
        };
    }
};

const queryModeration = async function (guildId, category) {
    try {
        const result = await moderation.findOne({
            where: {
                guildId,
                category,
            }
        });

        return {
            error: false,
            status: 200,
            title: "Moderation",
            desc: "Moderation configuration.",
            content: result !== null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation",
            desc: "Failed to query moderation. " + error.name,
            content: null
        };
    }
};

module.exports = {
    allowModeration,
    denyModeration,
    queryModeration,
};