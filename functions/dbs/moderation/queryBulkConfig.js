const {
    moderation,
    modChannels,
    joinMessage,
    leaveMessage,
    chatRevive,
    wordFilters,
    spamProtection
} = require("#preload/db/moderation");

const queryBulkConfig = async function (guildId) {
    try {
        const [
            restrictions,
            channels,
            join,
            leave,
            revive,
            filters,
            spam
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
            chatRevive.findByPk(guildId),
            wordFilters.findAll({
                where: { guildId },
                attributes: [
                    "word",
                    "strict",
                    "channelId"
                ],
                raw: true
            }),
            spamProtection.findByPk(guildId, {
                attributes: [
                    "log",
                    "delete",
                    "warn",
                    "window"
                ],
                raw: true
            })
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
            logging: [],
            links: [],
            invite: []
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

            for (const category of Object.keys(bypassConfig)) {
                if (
                    channel.category ===
                    `bypass:${category}:${channel.channelId}`
                ) {
                    bypassConfig[category].push(
                        channel.channelId
                    );

                    break;
                }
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
                revive,
                spam,
                wordFilters: filters.map(filter => ({
                    word: filter.word,
                    strict: filter.strict,
                    channelId: filter.channelId === "global"
                        ? null
                        : filter.channelId
                }))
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