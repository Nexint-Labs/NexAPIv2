
const express = require("express");
const WebSocket = require("ws");
const { randomUUID } = require("node:crypto");

const { app, wss } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const { log } = require("#functions/core/log.mjs");
const {
    serviceEvents
} = require("#functions/api/serviceEvents");

const {
    getServices
} = require("#functions/api/serviceRegistry");

const router = express.Router();

const operations = [
    "restart",
    "refresh",
    "reload"
];

const getServiceStatus = function () {
    const services = [];
    const now = Date.now();

    for (const registered of getServices()) {
        const instances = [];

        for (const ws of wss.clients) {
            if (ws.readyState !== WebSocket.OPEN) continue;
            if (!ws.service) continue;

            if (ws.service.name !== registered.name) {
                continue;
            }

            let status = "online";

            if (now - ws.service.lastHeartbeat > 15000) {
                status = "stale";
            }

            instances.push({
                ...ws.service,
                maintenance: ws.maintenance ?? null,
                status
            });
        }

        let status = "disconnected";

        if (instances.length) {
            status = "stale";
        }

        if (instances.some(instance =>
            instance.status === "online"
        )) {
            status = "online";
        }

        services.push({
            name: registered.name,
            registeredAt: registered.registeredAt,
            status,
            instances
        });
    }

    return services;
};

router.query("/", express.json(), async (req, res) => {
    if (!authReq(req, res)) return;

    return res.status(200).json({
        error: false,
        status: 200,
        title: "Services",
        desc: "Registered Nexint services.",
        content: getServiceStatus()
    });
});

router.post("/stream", express.json(), (req, res) => {
    if (!authReq(req, res)) return;

    res.status(200);

    res.setHeader(
        "Content-Type",
        "text/event-stream; charset=utf-8"
    );

    res.setHeader(
        "Cache-Control",
        "no-cache, no-store, no-transform"
    );

    res.setHeader("X-Accel-Buffering", "no");

    res.flushHeaders();

    const send = function (message) {
        if (res.destroyed || res.writableEnded) return;

        if (!res.write(message)) {
            res.destroy();
        }
    };

    const publish = function () {
        const services = getServiceStatus();

        send(
            `event: services\n` +
            `data: ${JSON.stringify(services)}\n\n`
        );
    };

    const keepAlive = setInterval(() => {
        send(": keepalive\n\n");
    }, 15000);

    const cleanup = function () {
        clearInterval(keepAlive);
        serviceEvents.off("update", publish);
    };

    res.once("close", cleanup);

    serviceEvents.on("update", publish);

    publish();
});


router.post("/action", express.json(), async (req, res) => {
    if (!authReq(req, res)) return;

    const { name, action, time = 60, message = ["Server Restart is happening!"] } = req.body;

    if (
        typeof name !== "string" ||
        !operations.includes(action) ||
        (action === "restart" && (!Number.isInteger(time) || time < 0 || time > 86400 ||
            !Array.isArray(message) || !message.every(value => typeof value === "string")))
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Invalid Request",
            desc: "Invalid service name or operation.",
            content: null
        });
    }

    const clients = [];

    for (const ws of wss.clients) {
        if (ws.readyState !== WebSocket.OPEN) continue;
        if (!ws.service) continue;
        if (ws.service.name !== name) continue;

        if (Date.now() - ws.service.lastHeartbeat > 45000) {
            continue;
        }

        clients.push(ws);
    }

    if (clients.length !== 1) {
        return res.status(409).json({
            error: true,
            status: 409,
            title: "Service Unavailable",
            desc: "Expected exactly one active service instance.",
            content: null
        });
    }

    const ws = clients[0];

    if (ws.operationPending || (ws.maintenance?.active && action !== "restart")) {
        return res.status(409).json({
            error: true,
            status: 409,
            title: "Operation Pending",
            desc: "An operation was recently dispatched.",
            content: null
        });
    }

    ws.operationPending = true;

    try {
        const requestId = randomUUID();
        const legacy = ws.maintenance == null;

        const response = await new Promise((resolve, reject) => {
            let dispatched = false;
            let disconnected = false;
            const cleanup = function () {
                clearTimeout(timeout);
                ws.off("message", onMessage);
                ws.off("close", onClose);
            };

            const onClose = function () {
                disconnected = true;
                if (dispatched) {
                    cleanup();
                    resolve({ type: "unconfirmed", value: "Service disconnected after dispatch; operation may still execute." });
                }
            };

            const onMessage = function (raw) {
                let data;
                try {
                    data = JSON.parse(raw.toString());
                } catch {
                    return;
                }

                if (![action, ...(action === "restart" ? ["restart-schedule", "restart-fail", "restart-invalid"] : [])].includes(data.type)) return;
                if (data.requestId !== requestId) {
                    if (data.requestId != null || !legacy || data.type !== action) return;
                }
                cleanup();
                resolve(data);
            };

            const timeout = setTimeout(() => {
                cleanup();
                if (dispatched) {
                    resolve({ type: "unconfirmed", value: "No acknowledgement received; operation may still execute." });
                } else {
                    reject(new Error("Service dispatch timed out."));
                }
            }, 5000);

            ws.on("message", onMessage);
            ws.once("close", onClose);

            ws.send(JSON.stringify({
                type: action,
                requestId,
                ...(action === "restart" ? { time, message } : {})
            }), error => {
                if (error) {
                    cleanup();
                    reject(error);
                    return;
                }

                dispatched = true;
                if (legacy || disconnected) {
                    cleanup();
                    resolve({
                        type: legacy ? "dispatched" : "unconfirmed",
                        value: legacy ? "Operation dispatched to legacy service." : "Service disconnected after dispatch; operation may still execute."
                    });
                }
            });
        });

        ws.operationPending = false;

        if (response.type === "restart-invalid") {
            return res.status(400).json({
                error: true,
                status: 400,
                title: "Invalid Maintenance",
                desc: response.value,
                content: null
            });
        }

        const acknowledged = !["dispatched", "unconfirmed"].includes(response.type);
        log.event(`${action} for ${name}: ${response.type}.`);

        return res.status(202).json({
            error: false,
            status: 202,
            title: acknowledged ? "Operation Acknowledged" : "Operation Dispatched",
            desc: response.type === "restart-schedule"
                ? `Maintenance scheduled for ${name}.`
                : `${name}: ${response.value}`,
            content: {
                name,
                action,
                response: response.type,
                acknowledged,
                maintenance: ws.maintenance ?? null
            }
        });
    } catch (error) {
        ws.operationPending = false;

        log.error("Service operation failed.", error);

        return res.status(502).json({
            error: true,
            status: 502,
            title: "Operation Failed",
            desc: "Service dispatch failed or could not be confirmed. Check service status before retrying.",
            content: null
        });
    }
});

module.exports = {
    async execute() {
        wss.on("connection", ws => {
            ws.on("message", raw => {
                let data;
                try {
                    data = JSON.parse(raw.toString());
                } catch {
                    return;
                }

                if (data.type === "heartbeat") {
                    ws.maintenance = data.value?.maintenance ?? null;
                } else if (data.type === "restart-schedule") {
                    ws.maintenance = data.value;
                } else if (data.type === "restart" || data.type === "restart-fail") {
                    ws.maintenance = { active: true, time: 0, message: [] };
                } else {
                    return;
                }

                serviceEvents.emit("update");
            });
        });

        app.use("/api/v1/services", router);
    }
};
