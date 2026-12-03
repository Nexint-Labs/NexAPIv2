const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    createModerationCase,
    queryModerationCases,
    liftModerationCase
} = require("#functions/dbs/moderation/addModCase");

const router = express.Router();

router.query('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const {
        guildId,
        targetId = null,
        type = null
    } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        (targetId !== null && (typeof targetId !== "string" || !targetId)) ||
        (type !== null && (typeof type !== "string" || !type))
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid moderation case query.",
            content: null
        });
        return;
    }

    const result = await queryModerationCases(
        guildId,
        targetId,
        type
    );

    res.status(result.status).json(result);
});

router.post('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const {
        guildId,
        moderatorId,
        type,
        targetId,
        reason = null
    } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof moderatorId !== "string" || !moderatorId ||
        typeof type !== "string" || !type ||
        typeof targetId !== "string" || !targetId ||
        (reason !== null && typeof reason !== "string")
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid moderation case information.",
            content: null
        });
        return;
    }

    const result = await createModerationCase(
        guildId,
        moderatorId,
        type,
        targetId,
        reason
    );

    res.status(result.status).json(result);
});

router.patch('/lift', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const {
        userId,
        guildId,
        caseId
    } = req.body;

    if (
        typeof userId !== "string" || !userId ||
        typeof guildId !== "string" || !guildId ||
        !Number.isSafeInteger(caseId) ||
        caseId < 1
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid warning case information.",
            content: null
        });
        return;
    }

    const result = await liftModerationCase(
        userId,
        guildId,
        caseId
    );

    res.status(result.status).json(result);
});

router.mountPath = '/moderation/cases';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router)
    }
}