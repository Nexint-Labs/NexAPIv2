const express = require("express");
const WebSocket = require("ws");

const { app, wss } = require("#apps/web");
const { authReq } = require("#functions/api/auth");

const router = express.Router();

router.query("/", express.json(), async (req, res) => {
    if (!authReq(req, res)) return;

    const services = [];
    const now = Date.now();

    for (const ws of wss.clients) {
        if (ws.readyState !== WebSocket.OPEN) continue;
        if (!ws.service) continue;

        let status = "online";

        if (now - ws.service.lastHeartbeat > 45000) {
            status = "stale";
        }

        services.push({
            ...ws.service,
            status
        });
    }

    return res.status(200).json({
        error: false,
        status: 200,
        title: "Services",
        desc: "Connected Nexint services.",
        content: services
    });
});

module.exports = {
    async execute() {
        app.use("/api/v1/services", router);
    }
};