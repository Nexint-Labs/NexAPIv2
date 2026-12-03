const express = require("express");
const bodyParser = require("body-parser");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const config = require("#config/settings/user");

const {
    getUserSettings,
    setUserSettings,
    delUserSettings
} = require("#functions/dbs/settings/userSettings");

const router = express.Router();
const jsonParser = bodyParser.json();

router.query('/user', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { userId } = req.body;

    if (typeof userId !== "string" || !userId.trim()) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Missing or invalid user ID.",
            content: null
        });
    }

    const result = await getUserSettings(userId);
    res.status(result.status).json(result);
});

router.patch('/user', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { userId, settings } = req.body;

    if (typeof userId !== "string" || !userId.trim()) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Missing or invalid user ID.",
            content: null
        });
    }

    const result = await setUserSettings(userId, settings);
    res.status(result.status).json(result);
});

router.delete('/user', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { userId } = req.body;

    if (typeof userId !== "string" || !userId.trim()) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Missing or invalid user ID.",
            content: null
        });
    }

    const result = await delUserSettings(userId);
    res.status(result.status).json(result);
});

router.query('/definitions', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    res.status(200).json({
        error: false,
        status: 200,
        title: "Settings Definitions",
        desc: "Retrieved settings definitions.",
        content: config
    });
});

router.mountPath = '/settings';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router);
    }
};