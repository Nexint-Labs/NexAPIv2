
const express = require("express");
const WebSocket = require("ws");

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

    const { name, action } = req.body;

    if (
        typeof name !== "string" ||
        !operations.includes(action)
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

    if (ws.operationPending) {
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
        await new Promise((resolve, reject) => {
            ws.send(JSON.stringify({
                type: action
            }), error => {
                if (error) return reject(error);
                resolve();
            });
        });

        log.event(`Dispatched ${action} to ${name}.`);

        setTimeout(() => {
            ws.operationPending = false;
        }, 30000).unref();

        return res.status(202).json({
            error: false,
            status: 202,
            title: "Operation Dispatched",
            desc: `${action} was dispatched to ${name}.`,
            content: {
                name,
                action
            }
        });
    } catch (error) {
        ws.operationPending = false;

        log.error("Service operation failed.", error);

        return res.status(502).json({
            error: true,
            status: 502,
            title: "Operation Failed",
            desc: "Could not dispatch service operation.",
            content: null
        });
    }
});

module.exports = {
    async execute() {
        app.use("/api/v1/services", router);
    }
};
