const WebSocket = require("ws");
const { wss } = require("#apps/web");
const { log } = require("#functions/core/log.mjs");
const {
    registerService
} = require("#functions/api/serviceRegistry");
const {
    publishServices
} = require("#functions/api/serviceEvents");
const {
    recordBotStats
} = require("#functions/dbs/analytics/botStats");

let heartbeatInterval = null;

function onConnection(ws) {
    log.event("New client connected");

    ws.isAlive = true;

    ws.on("pong", () => {
        ws.isAlive = true;
    });

    ws.send("Welcome to the WebSocket server!");

    ws.on("message", (message) => {
        let data;

        try {
            data = JSON.parse(message.toString());
        } catch {
            return;
        }

        if (!data || data.type !== "heartbeat") return;

        const value = data.value;

        if (!value || typeof value.name !== "string") return;
        if (!value.name.trim() || value.name.length > 100) return;
        if (!Number.isFinite(value.uptime)) return;
        if (!value.memory || !Number.isFinite(value.memory.rss)) return;

        let discord = null;

        const stats = value.discord;

        if (
            stats &&
            typeof stats.botId === "string" &&
            /^\d{17,20}$/.test(stats.botId) &&
            Number.isSafeInteger(stats.guilds) &&
            stats.guilds >= 0 &&
            Number.isSafeInteger(stats.members) &&
            stats.members >= 0 &&
            Number.isSafeInteger(stats.clusters) &&
            stats.clusters > 0 &&
            Number.isSafeInteger(stats.updatedAt)
        ) {
            discord = {
                botId: stats.botId,
                guilds: stats.guilds,
                members: stats.members,
                clusters: stats.clusters,
                updatedAt: stats.updatedAt
            };
        }

        let identity = null;

        if (discord) {
            let color = null;

            if (
                typeof value.color === "string" &&
                /^#[0-9a-fA-F]{6}$/.test(value.color)
            ) {
                color = value.color;
            }

            identity = {
                botId: discord.botId,
                color
            };
        }

        try {
            registerService(value.name, identity);
        } catch (error) {
            log.error("Could not register service.", error);
            return;
        }

        if (discord) {
            void recordBotStats(discord);
        }

        ws.service = {
            name: value.name,
            version: value.version,

            framework: value.framework,
            frameworkVersion: value.frameworkVersion,
            frameworkID: value.frameworkID,

            pid: value.pid,
            uptime: value.uptime,

            memory: value.memory,
            discord,

            lastHeartbeat: Date.now()
        };
        publishServices();
    });

    ws.on("close", () => {
        log.event("Client disconnected");

        if (ws.service) {
            publishServices();
        }
    });
}

module.exports = {
    async execute() {
        wss.on("connection", onConnection);

        heartbeatInterval = setInterval(() => {
            for (const ws of wss.clients) {
                if (ws.isAlive === false) {
                    ws.terminate();
                    continue;
                }

                if (ws.readyState !== WebSocket.OPEN) continue;

                ws.isAlive = false;
                ws.ping();
                publishServices();
            }
        }, 5000);
    },

    async close() {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;

        wss.off("connection", onConnection);
    }
};