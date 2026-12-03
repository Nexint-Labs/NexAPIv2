const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    createChatRevive,
    deleteChatRevive,
    queryChatRevive,
    claimChatRevive
} = require("#functions/dbs/moderation/addChatRevive");

const router = express.Router();

router.query('/', async (req, res) => {

    if (!authReq(req, res)) return;

    const { guildId } = req.body;

    if (!guildId) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID is required.",
            content: null
        });
        return;
    }

    const result = await queryChatRevive(guildId);
    res.status(result.status).json(result);
});

router.post('/', async (req, res) => {

    if (!authReq(req, res)) return;

    const {
        guildId,
        channelId,
        roleId,
        cooldownSeconds
    } = req.body;

    if (!guildId || !channelId || !roleId ||
        !Number.isInteger(cooldownSeconds) ||
        cooldownSeconds < 1 ||
        cooldownSeconds > 2419200) {

        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid chat revival configuration.",
            content: null
        });
        return;
    }

    const result = await createChatRevive(
        guildId,
        channelId,
        roleId,
        cooldownSeconds
    );

    res.status(result.status).json(result);
});

router.delete('/', async (req, res) => {

    if (!authReq(req, res)) return;

    const { guildId } = req.body;

    if (!guildId) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild ID is required.",
            content: null
        });
        return;
    }

    const result = await deleteChatRevive(guildId);
    res.status(result.status).json(result);
});

router.post('/claim', async (req, res) => {

    if (!authReq(req, res)) return;

    const { guildId, channelId } = req.body;

    if (!guildId || !channelId) {
        res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Guild and channel IDs are required.",
            content: null
        });
        return;
    }

    const result = await claimChatRevive(
        guildId,
        channelId
    );

    res.status(result.status).json(result);
});

router.mountPath = '/moderation/revive';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router);
    }
};