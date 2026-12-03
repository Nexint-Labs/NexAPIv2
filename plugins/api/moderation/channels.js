const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    createModChannels,
    deleteModChannels,
    queryModChannels
} = require("#functions/dbs/moderation/addModChannels");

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

    const result = await queryModChannels(
        guildId,
        category
    );

    res.status(result.status).json(result);
});

router.post('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId, channelId, category } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof channelId !== "string" || !channelId ||
        typeof category !== "string" || !category
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID, channel ID and category are required.",
            content: null
        });
        return;
    }

    const result = await createModChannels(
        guildId,
        channelId,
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

    const result = await deleteModChannels(
        guildId,
        category
    );

    res.status(result.status).json(result);
});

router.mountPath = '/moderation/channels';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router)
    }
}