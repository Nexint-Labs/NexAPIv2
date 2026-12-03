const express = require("express");
const bodyParser = require("body-parser");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");

const {
    recordGuild,
    syncGuilds,
    getGuilds,
    getGuildHistory
} = require("#functions/dbs/guilds/guilds");

const router = express.Router();
const jsonParser = bodyParser.json();

const validId = function (value) {
    return typeof value === "string" &&
        /^\d{17,20}$/.test(value);
};

const validTimestamp = function (value) {
    return Number.isSafeInteger(value) &&
        value > 0 &&
        value <= Date.now() + 30000;
};

const validGuild = function (guild) {
    if (!guild) return false;
    if (!validId(guild.guildId)) return false;

    if (typeof guild.name !== "string") return false;
    if (!guild.name.trim() || guild.name.length > 100) return false;

    if (!Number.isSafeInteger(guild.memberCount)) return false;
    if (guild.memberCount < 0) return false;

    if (guild.icon != null && (
        typeof guild.icon !== "string" ||
        !/^[a-zA-Z0-9_]{1,128}$/.test(guild.icon)
    )) return false;

    if (guild.joinedAt != null &&
        !validTimestamp(guild.joinedAt)
    ) return false;

    return true;
};

router.query('/', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId = null,
        search = null,
        page = 0,
        active = true
    } = req.body ?? {};

    if (
        (botId !== null && !validId(botId)) ||
        (search !== null && (
            typeof search !== "string" ||
            search.length > 100
        )) ||
        !Number.isSafeInteger(page) ||
        page < 0 ||
        page > 10000 ||
        typeof active !== "boolean"
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid guild filters.",
            content: null
        });
    }

    const result = await getGuilds({
        botId,
        search,
        page,
        active
    });

    res.status(result.status).json(result);
});

router.query('/history', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId = null,
        guildId = null,
        page = 0
    } = req.body ?? {};

    if (
        (botId !== null && !validId(botId)) ||
        (guildId !== null && !validId(guildId)) ||
        !Number.isSafeInteger(page) ||
        page < 0 ||
        page > 10000
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid guild history filters.",
            content: null
        });
    }

    const result = await getGuildHistory({
        botId,
        guildId,
        page
    });

    res.status(result.status).json(result);
});

router.post('/join', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const data = req.body ?? {};

    if (
        !validId(data.botId) ||
        !validGuild(data) ||
        !validTimestamp(data.observedAt)
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid guild data.",
            content: null
        });
    }

    const result = await recordGuild(data, "join");
    res.status(result.status).json(result);
});

router.post('/leave', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const data = req.body ?? {};

    if (
        !validId(data.botId) ||
        !validGuild(data) ||
        !validTimestamp(data.observedAt)
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid guild data.",
            content: null
        });
    }

    const result = await recordGuild(data, "leave");
    res.status(result.status).json(result);
});

router.post('/sync', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId,
        guilds,
        observedAt
    } = req.body ?? {};

    if (
        !validId(botId) ||
        !validTimestamp(observedAt) ||
        !Array.isArray(guilds) ||
        guilds.length > 20000 ||
        !guilds.every(validGuild)
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid guild synchronization.",
            content: null
        });
    }

    const seen = {};

    for (const guild of guilds) {
        if (seen[guild.guildId]) {
            return res.status(400).json({
                error: true,
                status: 400,
                title: "Malformed Request",
                desc: "Duplicate guild ID.",
                content: null
            });
        }

        seen[guild.guildId] = true;
    }

    const result = await syncGuilds(
        botId,
        guilds,
        observedAt
    );

    res.status(result.status).json(result);
});

router.mountPath = '/guilds';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router);
    }
};