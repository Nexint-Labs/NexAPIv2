const { Op } = require('sequelize');
const { chatRevive } = require('#preload/db/moderation');

const createChatRevive = async function (
    guildId,
    channelId,
    roleId,
    cooldownSeconds
) {
    try {
        // Preserve the previous cooldown timestamp when editing.
        const existing = await chatRevive.findByPk(guildId);

        if (existing) {
            await existing.update({
                channelId,
                roleId,
                cooldownSeconds
            });
        } else {
            await chatRevive.create({
                guildId,
                channelId,
                roleId,
                cooldownSeconds,
                lastRevivedAt: 0
            });
        }

        return {
            error: false,
            status: 200,
            title: "Chat Revival",
            desc: "Chat revival has been configured.",
            content: null
        };
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Chat Revival",
            desc: `Failed to configure chat revival: ${error.name}`,
            content: null
        };
    }
};

const deleteChatRevive = async function (guildId) {
    try {
        const count = await chatRevive.destroy({
            where: { guildId }
        });

        return {
            error: false,
            status: 200,
            title: "Chat Revival",
            desc: count
                ? 'Chat revival has been disabled.'
                : 'Chat revival is already disabled.',
            content: null
        };
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Chat Revival",
            desc: `Failed to disable chat revival: ${error.name}`,
            content: null
        };
    }
};

const queryChatRevive = async function (guildId) {
    const config = await chatRevive.findByPk(guildId);

    return {
        error: false,
        status: 200,
        title: "Chat Revival",
        desc: "Chat revival configuration.",
        content: config
    };
};

const claimChatRevive = async function (guildId, channelId) {
    const config = await chatRevive.findByPk(guildId);

    if (!config) {
        return {
            error: true,
            status: 404,
            title: "Chat Revival",
            desc: 'Chat revival is not enabled in this server.',
            content: null
        };
    }

    if (channelId !== config.channelId) {
        return {
            error: true,
            status: 400,
            title: "Chat Revival",
            desc: `Chat revival is only available in <#${config.channelId}>.`,
            content: null
        };
    }

    const now = Math.floor(Date.now() / 1000);
    const nextAvailable = Number(config.lastRevivedAt)
        + config.cooldownSeconds;

    if (now < nextAvailable) {
        return {
            error: true,
            status: 429,
            title: "Chat Revival",
            desc: `Chat revival is available <t:${nextAvailable}:R>.`,
            content: null
        };
    }

    const [updated] = await chatRevive.update(
        { lastRevivedAt: now },
        {
            where: {
                guildId,
                channelId,
                roleId: config.roleId,
                cooldownSeconds: config.cooldownSeconds,
                lastRevivedAt: {
                    [Op.lte]: now - config.cooldownSeconds
                }
            }
        }
    );

    if (!updated) {
        const latest = await chatRevive.findByPk(guildId);

        if (!latest) {
            return {
                error: true,
                status: 404,
                title: "Chat Revival",
                desc: 'Chat revival has been disabled.',
                content: null
            };
        }

        return {
            error: true,
            status: 409,
            title: "Chat Revival",
            desc: 'Chat revival configuration or cooldown has changed. Please try again.',
            content: null
        };
    }

    return {
        error: false,
        status: 200,
        title: "Chat Revival",
        desc: "Chat revival claimed.",
        content: {
            roleId: config.roleId,
            nextAvailable: now + config.cooldownSeconds
        }
    };
};

module.exports = {
    createChatRevive,
    deleteChatRevive,
    queryChatRevive,
    claimChatRevive
};