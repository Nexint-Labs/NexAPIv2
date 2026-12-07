const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");

const {
    enableWordFilter,
    disableWordFilter
} = require("#functions/dbs/moderation/wordFilter");

const router = express.Router();

const validId = function (value) {
    return typeof value === "string" &&
        /^\d{17,20}$/.test(value);
};

const validate = function (body) {
    const { guildId, word, channelId } = body;

    return (
        validId(guildId) &&
        typeof word === "string" &&
        word.trim().length > 0 &&
        word.trim().length <= 100 &&
        (channelId == null || validId(channelId))
    );
};

const malformed = function (res) {
    return res.status(400).json({
        error: true,
        status: 400,
        title: "Malformed Request",
        desc: "Invalid word filter configuration.",
        content: null
    });
};

router.post("/", async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        guildId,
        word,
        strict = true,
        channelId = null
    } = req.body ?? {};

    if (
        !validate(req.body ?? {}) ||
        typeof strict !== "boolean"
    ) {
        return malformed(res);
    }

    const result = await enableWordFilter(
        guildId,
        word,
        strict,
        channelId
    );

    res.status(result.status).json(result);
});

router.delete("/", async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        guildId,
        word,
        channelId = null
    } = req.body ?? {};

    if (!validate(req.body ?? {})) {
        return malformed(res);
    }

    const result = await disableWordFilter(
        guildId,
        word,
        channelId
    );

    res.status(result.status).json(result);
});

router.mountPath = "/moderation/wordfilter";

module.exports = {
    async execute() {
        app.use("/api/v1" + router.mountPath, router);
    }
};