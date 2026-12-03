const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    createJoinMessage,
    deleteJoinMessage,
    queryJoinMessage
} = require("#functions/dbs/moderation/addJoinMessages");

const router = express.Router();

router.query('/', async (req, res) => {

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

    const result = await queryJoinMessage(guildId);
    res.status(result.status).json(result);
});

router.post('/', async (req, res) => {

    // Authenticate
    if (!authReq(req, res)) return;

    const { guildId, channelId, message } = req.body;

    if (
        typeof guildId !== "string" || !guildId ||
        typeof channelId !== "string" || !channelId ||
        typeof message !== "string" || !message.trim()
    ) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID, channel ID and message are required.",
            content: null
        });
        return;
    }

    const result = await createJoinMessage(
        guildId,
        channelId,
        message
    );

    res.status(result.status).json(result);
});

router.delete('/', async (req, res) => {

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

    const result = await deleteJoinMessage(guildId);
    res.status(result.status).json(result);
});

router.mountPath = '/moderation/join';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router)
    }
}