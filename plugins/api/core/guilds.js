const express = require("express");

const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const { log } = require("#functions/core/log.mjs");

const {
    recordGuild,
    syncGuilds,
    getGuilds,
    getGuildHistory
} = require("#functions/dbs/guilds/guilds");

const router = express.Router();

const validId = function (value) {
    return typeof value === "string" &&
        /^\d{17,20}$/.test(value);
};

const validGuild = function (data) {
    if (!data) return false;

    return (
        validId(data.guildId) &&
        typeof data.name === "string" &&
        data.name.length > 0 &&
        data.name.length <= 100 &&
        Number.isSafeInteger(data.memberCount) &&
        data.memberCount >= 0 &&
        (
            data.icon == null ||
            (
                typeof data.icon === "string" &&
                /^[a-zA-Z0-9_]{1,128}$/.test(data.icon)
            )
        ) &&
        (
            data.joinedAt == null ||
            Number.isSafeInteger(data.joinedAt)
        )
    );
};

const respond = function (
    res, status, title, desc, content = null
) {
    return res.status(status).json({
        error: status >= 400,
        status,
        title,
        desc,
        content
    });
};

const execute = async function (res, operation) {
    try {
        const content = await operation();

        return respond(
            res,
            200,
            "Success",
            "Guild operation completed.",
            content
        );
    } catch (error) {
        log.error("Guild operation failed.", error);

        return respond(
            res,
            500,
            "Internal Error",
            "Guild operation failed."
        );
    }
};

router.query("/", express.json(), async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId,
        search,
        page = 0,
        active = true
    } = req.body;

    if (
        (botId != null && !validId(botId)) ||
        (search != null && (
            typeof search !== "string" ||
            search.length > 100
        )) ||
        !Number.isSafeInteger(page) ||
        page < 0 ||
        page > 10000 ||
        typeof active !== "boolean"
    ) {
        return respond(
            res, 400, "Invalid Request",
            "Invalid guild filters."
        );
    }

    return await execute(res, () => getGuilds({
        botId,
        search,
        page,
        active
    }));
});

router.query("/history", express.json(), async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId,
        guildId,
        page = 0
    } = req.body;

    if (
        (botId != null && !validId(botId)) ||
        (guildId != null && !validId(guildId)) ||
        !Number.isSafeInteger(page) ||
        page < 0 ||
        page > 10000
    ) {
        return respond(
            res, 400, "Invalid Request",
            "Invalid history filters."
        );
    }

    return await execute(res, () => getGuildHistory({
        botId,
        guildId,
        page
    }));
});

for (const type of ["join", "leave"]) {
    router.post(`/${type}`, express.json(), async (req, res) => {
        if (!authReq(req, res)) return;

        const data = req.body;

        if (!validId(data.botId) || !validGuild(data)) {
            return respond(
                res, 400, "Invalid Request",
                "Invalid guild data."
            );
        }

        return await execute(
            res,
            () => recordGuild(data, type)
        );
    });
}

router.post("/sync", express.json({
    limit: "5mb"
}), async (req, res) => {
    if (!authReq(req, res)) return;

    const { botId, guilds } = req.body;

    if (
        !validId(botId) ||
        !Array.isArray(guilds) ||
        guilds.length > 20000 ||
        !guilds.every(validGuild)
    ) {
        return respond(
            res, 400, "Invalid Request",
            "Invalid guild synchronization."
        );
    }

    return await execute(
        res,
        () => syncGuilds(botId, guilds)
    );
});

module.exports = {
    async execute() {
        app.use("/api/v1/guilds", router);
    }
};