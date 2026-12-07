const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");

const {
    createSpam,
    deleteSpam
} = require("#functions/dbs/moderation/addSpam");

const router = express.Router();

const validGuildId = function (guildId) {
    return typeof guildId === "string" &&
        /^\d{17,20}$/.test(guildId);
};

const malformed = function (res, desc) {
    return res.status(400).json({
        error: true,
        status: 400,
        title: "Malformed Request",
        desc,
        content: null
    });
};

router.post("/", async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        guildId,
        log,
        delete: del,
        warn,
        window
    } = req.body ?? {};

    if (!validGuildId(guildId)) {
        return malformed(res, "Invalid guild ID.");
    }

    if (
        ![log, del, warn, window].every(
            value =>
                Number.isSafeInteger(value) &&
                value > 0
        )
    ) {
        return malformed(
            res,
            "Spam settings must be positive integers."
        );
    }

    if (log > del || del > warn) {
        return malformed(
            res,
            "Thresholds must be in ascending order."
        );
    }

    if (warn > 100 || window > 60) {
        return malformed(
            res,
            "Maximum threshold: 100. Maximum window: 60s."
        );
    }

    const result = await createSpam(guildId, {
        log,
        delete: del,
        warn,
        window
    });

    res.status(result.status).json(result);
});

router.delete("/", async (req, res) => {
    if (!authReq(req, res)) return;

    const { guildId } = req.body ?? {};

    if (!validGuildId(guildId)) {
        return malformed(res, "Invalid guild ID.");
    }

    const result = await deleteSpam(guildId);

    res.status(result.status).json(result);
});

router.mountPath = "/moderation/spam";

module.exports = {
    async execute() {
        app.use("/api/v1" + router.mountPath, router);
    }
};