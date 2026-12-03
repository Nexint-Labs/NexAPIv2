
const express = require("express");

const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const { log } = require("#functions/core/log.mjs");

const {
    gracefulShutdown
} = require("@nexint/lumina/power");

const router = express.Router();

let restarting = false;

router.post("/restart", express.json(), (req, res) => {
    if (!authReq(req, res)) return;

    if (restarting) {
        return res.status(409).json({
            error: true,
            status: 409,
            title: "Restart Pending",
            desc: "NexAPI is already restarting.",
            content: null
        });
    }

    restarting = true;

    res.once("finish", () => {
        setTimeout(async () => {
            try {
                log.event("Remote NexAPI restart requested.");

                await gracefulShutdown(
                    "Remote Restart",
                    false
                );

                process.exit(1);
            } catch (error) {
                restarting = false;

                log.error("Restart failed.", error);
            }
        }, 1000);
    });

    return res.status(202).json({
        error: false,
        status: 202,
        title: "Restart Scheduled",
        desc: "NexAPI restart has been scheduled.",
        content: null
    });
});

module.exports = {
    async execute() {
        app.use("/api/v1/lifecycle", router);
    }
};
