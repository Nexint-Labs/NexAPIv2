// Mini little web server
const WebSocket = require('ws');
const { createServer } = require('http');
const express = require('express');
const { log } = require('#functions/core/log.mjs');
const { token } = require('#config/core/api');
const { timingSafeEqual } = require("node:crypto");

let closing = null;

const app = express();
const server = createServer(app);
const wss = new WebSocket.Server({
    server,

    verifyClient(info, done) {
        if (typeof token !== "string" || token.length < 8) {
            return done(false, 503, "Service Unavailable");
        }

        const authorization = info.req.headers.authorization;

        if (typeof authorization !== "string") {
            return done(false, 401, "Unauthorized");
        }

        const expected = Buffer.from(`Bearer ${token}`);
        const received = Buffer.from(authorization);

        if (expected.length !== received.length) {
            return done(false, 401, "Unauthorized");
        }

        if (!timingSafeEqual(expected, received)) {
            return done(false, 401, "Unauthorized");
        }

        return done(true);
    }
});

// Use express.json
app.use(express.json({
    limit: "5mb"
}));

// Modular export
module.exports = {
    app,
    server,
    wss,

    async execute() {

        if (typeof token !== "string" || token.length === 0) {
            log.error("Server token is missing or invalid.", new Error("Token is missing or does not exist."));
        } else if (token.length < 8) {
            log.error("Token length is not big enough.", new Error("Token is too small."));
        }

        await new Promise((resolve, reject) => {
            const onError = (error) => {
                server.off("listening", onListening);
                reject(error);
            };

            const onListening = () => {
                server.off("error", onError);
                log.success(`Listening at port ${process.env.PORT}`);
                resolve();
            };

            server.once("error", onError);
            server.once("listening", onListening);
            server.listen(process.env.PORT);
        });
    },

    async close() {
        if (closing) {
            return closing;
        }

        closing = (async function () {

            log.info("Closing WebSocket server...");

            for (const client of wss.clients) {
                client.terminate();
            }

            await new Promise((resolve, reject) => {
                wss.close(error => {
                    if (error) reject(error);
                    else resolve();
                });
            });

            log.success("WebSocket server closed.");

            if (server.listening) {

                log.info("Closing HTTP server...");

                const pending = server[Symbol.asyncDispose]();

                const timeout = setTimeout(() => {
                    log.warn("Forcing remaining HTTP connections closed.");
                    server.closeAllConnections();
                }, 5000);

                try {
                    await pending;
                } finally {
                    clearTimeout(timeout);
                }

                log.success("HTTP server closed.");
            }

        })();

        return closing;
    }
}