const { modChannels } = require("#preload/db/moderation");

const createModChannels = async function (guildId, channelId, category) {
    try {

        // Create / update the channel.
        await modChannels.upsert({
            guildId: guildId,
            channelId: channelId,
            category
        });

        return {
            error: false,
            status: 200,
            title: "Moderation Channels",
            desc: `${category} has been set to <#${channelId}>!`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Channels",
            desc: "An unspecified error has occurred. " + error.name,
            content: null
        };
    }
}

const deleteModChannels = async function (guildId, category) {
    try {
        const rowCount = await modChannels.destroy({
            where: {
                guildId: guildId,
                category
            }
        });

        if (!rowCount) {
            return {
                error: false,
                status: 200,
                title: "Moderation Channels",
                desc: `${category} logging is not configured in this server.`,
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Moderation Channels",
            desc: `${category} logging has been disabled.`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Channels",
            desc: "Failed to delete moderation channel. " + error.name,
            content: null
        };
    }
}

const queryModChannels = async function (guildId, category) {
    try {
        const result = await modChannels.findOne({
            where: {
                guildId: guildId,
                category
            }
        });

        return {
            error: false,
            status: 200,
            title: "Moderation Channels",
            desc: "Moderation channel configuration.",
            content: result ? result.channelId : null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Channels",
            desc: "Failed to query moderation channel. " + error.name,
            content: null
        };
    }
};

module.exports = {
    createModChannels,
    deleteModChannels,
    queryModChannels,
}