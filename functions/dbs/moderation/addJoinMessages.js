const { joinMessage } = require("#preload/db/moderation");

const createJoinMessage = async function (guildId, channelId, message) {
    try {

        // Create / update the channel.
        await joinMessage.upsert({
            guildId: guildId,
            channelId: channelId,
            message: message,
        });

        return {
            error: false,
            status: 200,
            title: "Join Messages",
            desc: `Saved the join message in <#${channelId}>!\nMessage: ${message}`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Join Messages",
            desc: "An unspecified error has occurred. " + error.name,
            content: null
        };
    }
}

const deleteJoinMessage = async function (guildId) {
    try {
        const rowCount = await joinMessage.destroy({
            where: {
                guildId: guildId,
            }
        });

        if (!rowCount) {
            return {
                error: false,
                status: 200,
                title: "Join Messages",
                desc: "Join messages are already disabled.",
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Join Messages",
            desc: "Join messages have been disabled.",
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Join Messages",
            desc: "Failed to delete join messages. " + error.name,
            content: null
        };
    }
}

const queryJoinMessage = async function (guildId) {
    try {
        const result = await joinMessage.findOne({
            where: {
                guildId: guildId,
            }
        });

        return {
            error: false,
            status: 200,
            title: "Join Messages",
            desc: "Join message configuration.",
            content: result ? result : null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Join Messages",
            desc: "Failed to query join messages. " + error.name,
            content: null
        };
    }
}

module.exports = {
    createJoinMessage,
    deleteJoinMessage,
    queryJoinMessage,
}