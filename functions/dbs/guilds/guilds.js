const { Op, Transaction } = require("sequelize");
const { log } = require("#functions/core/log.mjs");

const {
    guildDB,
    guilds,
    guildEvents
} = require("#preload/db/guilds");

const recordGuild = async function (data, type) {
    try {
        return await guildDB.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async transaction => {
            const now = data.observedAt;

            const where = {
                botId: data.botId,
                guildId: data.guildId
            };

            const existing = await guilds.findOne({
                where,
                transaction
            });

            if (existing && Number(existing.lastSeen) > now) {
                return {
                    error: false,
                    status: 200,
                    title: "Guild Event",
                    desc: "Outdated guild event ignored.",
                    content: {
                        ignored: true
                    }
                };
            }

            const active = type === "join";

            const changed = !existing ||
                existing.active !== active;

            const values = {
                ...where,
                name: data.name,
                icon: data.icon ?? null,
                memberCount: data.memberCount,
                lastSeen: now,
                active
            };

            if (active) {
                values.joinedAt = data.joinedAt ?? now;
                values.leftAt = null;
            } else if (changed) {
                values.leftAt = now;
            }

            if (existing) {
                await existing.update(values, {
                    transaction
                });
            } else {
                await guilds.create(values, {
                    transaction
                });
            }

            if (changed) {
                await guildEvents.create({
                    botId: data.botId,
                    guildId: data.guildId,
                    guildName: data.name,
                    memberCount: data.memberCount,
                    type,
                    timestamp: now
                }, {
                    transaction
                });
            }

            return {
                error: false,
                status: 200,
                title: "Guild Event",
                desc: "Recorded guild event.",
                content: values
            };
        });
    } catch (error) {
        log.error("Failed to record guild event.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to record guild event.",
            content: null
        };
    }
};

const syncGuilds = async function (
    botId, entries, observedAt
) {
    try {
        return await guildDB.transaction({
            type: Transaction.TYPES.IMMEDIATE
        }, async transaction => {
            const existing = await guilds.findAll({
                where: { botId },
                transaction,
                raw: true
            });

            const existingGuilds = {};
            const records = [];

            for (const guild of existing) {
                existingGuilds[guild.guildId] = guild;
            }

            for (const entry of entries) {
                const previous = existingGuilds[entry.guildId];

                if (
                    previous &&
                    Number(previous.lastSeen) >= observedAt
                ) {
                    continue;
                }

                records.push({
                    botId,
                    guildId: entry.guildId,
                    name: entry.name,
                    icon: entry.icon ?? null,
                    memberCount: entry.memberCount,
                    joinedAt: entry.joinedAt ?? null,
                    leftAt: null,
                    lastSeen: observedAt,
                    active: true
                });
            }

            if (records.length) {
                await guilds.bulkCreate(records, {
                    updateOnDuplicate: [
                        "name",
                        "icon",
                        "memberCount",
                        "joinedAt",
                        "leftAt",
                        "lastSeen",
                        "active",
                        "updatedAt"
                    ],
                    transaction
                });
            }

            return {
                error: false,
                status: 200,
                title: "Guild Synchronization",
                desc: "Synchronized guild directory.",
                content: {
                    botId,
                    synchronized: entries.length,
                    updated: records.length
                }
            };
        });
    } catch (error) {
        log.error("Failed to synchronize guilds.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to synchronize guild directory.",
            content: null
        };
    }
};

const getGuilds = async function ({
    botId,
    search,
    page = 0,
    active = true
}) {
    try {
        const where = { active };

        if (botId) {
            where.botId = botId;
        }

        if (search) {
            where[Op.or] = [
                {
                    name: {
                        [Op.like]: `%${search}%`
                    }
                },
                {
                    guildId: search
                }
            ];
        }

        const result = await guilds.findAndCountAll({
            where,
            order: [
                ["memberCount", "DESC"],
                ["guildId", "ASC"],
                ["botId", "ASC"]
            ],
            limit: 50,
            offset: page * 50,
            raw: true
        });

        return {
            error: false,
            status: 200,
            title: "Guild Directory",
            desc: "Retrieved guild directory.",
            content: {
                total: result.count,
                page,
                pageSize: 50,
                guilds: result.rows
            }
        };
    } catch (error) {
        log.error("Failed to retrieve guild directory.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve guild directory.",
            content: null
        };
    }
};

const getGuildHistory = async function ({
    botId,
    guildId,
    page = 0
}) {
    try {
        const where = {};

        if (botId) {
            where.botId = botId;
        }

        if (guildId) {
            where.guildId = guildId;
        }

        const result = await guildEvents.findAndCountAll({
            where,
            order: [
                ["timestamp", "DESC"],
                ["id", "DESC"]
            ],
            limit: 50,
            offset: page * 50,
            raw: true
        });

        return {
            error: false,
            status: 200,
            title: "Guild History",
            desc: "Retrieved guild history.",
            content: {
                total: result.count,
                page,
                pageSize: 50,
                events: result.rows
            }
        };
    } catch (error) {
        log.error("Failed to retrieve guild history.", error);

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve guild history.",
            content: null
        };
    }
};

module.exports = {
    recordGuild,
    syncGuilds,
    getGuilds,
    getGuildHistory
};