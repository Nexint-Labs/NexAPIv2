const {
    moderation,
    modChannels,
    joinMessage,
    leaveMessage,
    chatRevive
} = require("#preload/db/moderation");

const queryBulkConfig = async function (guildId) {
    try {
        const [
            restrictions,
            channels,
            join,
            leave,
            revive
        ] = await Promise.all([
            moderation.findAll({
                where: { guildId }
            }),
            modChannels.findAll({
                where: { guildId }
            }),
            joinMessage.findOne({
                where: { guildId }
            }),
            leaveMessage.findOne({
                where: { guildId }
            }),
            chatRevive.findByPk(guildId)
        ]);

        const moderationConfig = {
            invite: false,
            links: false,
            swears: false,
            slurs: false
        };

        const channelConfig = {
            modlog: null,
            msglog: null,
            honeypot: null
        };

        const bypassConfig = {
            logging: []
        };

        for (const restriction of restrictions) {
            if (Object.hasOwn(
                moderationConfig,
                restriction.category
            )) {
                moderationConfig[restriction.category] = true;
            }
        }

        for (const channel of channels) {
            if (Object.hasOwn(
                channelConfig,
                channel.category
            )) {
                channelConfig[channel.category] =
                    channel.channelId;

                continue;
            }

            if (
                channel.category ===
                `bypass:logging:${channel.channelId}`
            ) {
                bypassConfig.logging.push(
                    channel.channelId
                );
            }
        }

        return {
            error: false,
            status: 200,
            title: "Moderation",
            desc: "Moderation configuration.",
            content: {
                moderation: moderationConfig,
                channels: channelConfig,
                bypass: bypassConfig,
                join,
                leave,
                revive
            }
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation",
            desc: "Failed to query moderation configuration. "
                + error.name,
            content: null
        };
    }
};

module.exports = {
    queryBulkConfig
};