const { leaveMessage } = require("#preload/db/moderation");

const createLeaveMessage = async function (guildId, channelId, message) {
    try {

        // Create / update the channel.
        await leaveMessage.upsert({
            guildId: guildId,
            channelId: channelId,
            message: message,
        });

        return {
            error: false,
            status: 200,
            title: "Leave Messages",
            desc: `Saved the leave message in <#${channelId}>!\nMessage: ${message}`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Leave Messages",
            desc: "An unspecified error has occurred. " + error.name,
            content: null
        };
    }
}

const deleteLeaveMessage = async function (guildId) {
    try {
        const rowCount = await leaveMessage.destroy({
            where: {
                guildId: guildId,
            }
        });

        if (!rowCount) {
            return {
                error: false,
                status: 200,
                title: "Leave Messages",
                desc: "Leave messages are already disabled.",
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Leave Messages",
            desc: "Leave messages have been disabled.",
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Leave Messages",
            desc: "Failed to delete leave messages. " + error.name,
            content: null
        };
    }
}

const queryLeaveMessage = async function (guildId) {
    try {
        const result = await leaveMessage.findOne({
            where: {
                guildId: guildId,
            }
        });

        return {
            error: false,
            status: 200,
            title: "Leave Messages",
            desc: "Leave message configuration.",
            content: result ? result : null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Leave Messages",
            desc: "Failed to query leave messages. " + error.name,
            content: null
        };
    }
}

module.exports = {
    createLeaveMessage,
    deleteLeaveMessage,
    queryLeaveMessage,
}