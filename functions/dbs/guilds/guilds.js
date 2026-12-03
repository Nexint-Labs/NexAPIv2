const { Op, Transaction } = require("sequelize");

const {
    guildDB,
    guilds,
    guildEvents
} = require("#preload/db/guilds");

const recordGuild = async function (data, type) {
    return await guildDB.transaction({
        type: Transaction.TYPES.IMMEDIATE
    }, async transaction => {
        const now = Date.now();

        const where = {
            botId: data.botId,
            guildId: data.guildId
        };

        const existing = await guilds.findOne({
            where,
            transaction
        });

        const active = type === "join";

        const changed = !existing || existing.active !== active;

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
        } else {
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

        return values;
    });
};

const syncGuilds = async function (botId, entries) {
    const now = Date.now();

    return await guildDB.transaction({
        type: Transaction.TYPES.IMMEDIATE
    }, async transaction => {
        const records = [];

        for (const entry of entries) {
            records.push({
                botId,
                guildId: entry.guildId,
                name: entry.name,
                icon: entry.icon ?? null,
                memberCount: entry.memberCount,
                joinedAt: entry.joinedAt ?? null,
                leftAt: null,
                lastSeen: now,
                active: true
            });
        }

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

        return {
            botId,
            synchronized: records.length
        };
    });
};

const getGuilds = async function ({
    botId,
    search,
    page = 0,
    active = true
}) {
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
            ["guildId", "ASC"]
        ],
        limit: 50,
        offset: page * 50,
        raw: true
    });

    return {
        total: result.count,
        page,
        pageSize: 50,
        guilds: result.rows
    };
};

const getGuildHistory = async function ({
    botId,
    guildId,
    page = 0
}) {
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
        total: result.count,
        page,
        pageSize: 50,
        events: result.rows
    };
};

module.exports = {
    recordGuild,
    syncGuilds,
    getGuilds,
    getGuildHistory
};