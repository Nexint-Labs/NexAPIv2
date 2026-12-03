const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    allowModeration,
    denyModeration,
    queryModeration
} = require("#functions/dbs/moderation/addModerate");
const { queryBulkConfig } = require("#functions/dbs/moderation/queryBulkConfig");

const router = express.Router();

router.query('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId, category } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof category !== "string" || !category
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID and category are required.",
            content: null
        });
        return;
    }

    const result = await queryModeration(
        guildId,
        category
    );

    res.status(result.status).json(result);
});

router.post('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId, category } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof category !== "string" || !category
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID and category are required.",
            content: null
        });
        return;
    }

    const result = await denyModeration(
        guildId,
        category
    );

    res.status(result.status).json(result);
});

router.delete('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId, category } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof category !== "string" || !category
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID and category are required.",
            content: null
        });
        return;
    }

    const result = await allowModeration(
        guildId,
        category
    );

    res.status(result.status).json(result);
});

router.query('/bulk', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId } = req.body;

    if (typeof guildId !== "string" || !guildId) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID is required.",
            content: null
        });
        return;
    }

    const result = await queryBulkConfig(guildId);

    res.status(result.status).json(result);
});

router.mountPath = '/moderation/config';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router)
    }
}