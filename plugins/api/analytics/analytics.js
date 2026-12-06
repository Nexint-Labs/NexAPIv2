const express = require("express");
const bodyParser = require("body-parser");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const {
    getGrowth
} = require("#functions/dbs/analytics/growth");

const {
    addUsage,
    getUsage,
    getUserUsage,
    getUsageHistory,
    getModuleUsage
} = require("#functions/dbs/analytics/usage");
const {
    getAnalyticsBots
} = require("#functions/dbs/analytics/bots");
const {
    getPerformance
} = require("#functions/dbs/analytics/performance");

const router = express.Router();
const jsonParser = bodyParser.json();

router.post('/usage', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId,
        userId,
        name,
        module,
        duration = null,
        failed = false,
        acknowledgementDuration = null,
        responseDuration = null
    } = req.body ?? {};

    if (
        typeof botId !== "string" || !botId.trim() ||
        typeof userId !== "string" || !userId.trim() ||
        typeof name !== "string" || !name.trim()
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Missing or invalid bot ID, user ID or username.",
            content: null
        });
    }


    if (module !== undefined && (typeof module !== "string" || !module.trim())) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid module.",
            content: null
        });
    }

    if (
        duration !== null &&
        (
            !Number.isSafeInteger(duration) ||
            duration < 0
        )
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid execution duration.",
            content: null
        });
    }

    if (
        typeof failed !== "boolean" ||
        (failed && duration === null)
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid execution outcome.",
            content: null
        });
    }

    for (const value of [
        acknowledgementDuration,
        responseDuration
    ]) {
        if (value === null) continue;

        if (
            !Number.isSafeInteger(value) ||
            value < 0 ||
            duration === null ||
            value > duration
        ) {
            return res.status(400).json({
                error: true,
                status: 400,
                title: "Malformed Request",
                desc: "Invalid interaction duration.",
                content: null
            });
        }
    }

    if (
        acknowledgementDuration !== null &&
        responseDuration !== null &&
        acknowledgementDuration > responseDuration
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid interaction timing order.",
            content: null
        });
    }

    const result = await addUsage(
        botId,
        userId,
        name,
        module,
        duration,
        failed,
        acknowledgementDuration,
        responseDuration
    );

    res.status(result.status).json(result);
});

router.query('/usage', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { botId = null, module = null } = req.body ?? {};

    if (
        (botId !== null && (typeof botId !== "string" || !botId.trim())) ||
        (module !== null && (typeof module !== "string" || !module.trim()))
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID or module.",
            content: null
        });
    }

    const result = await getUsage(botId, module);
    res.status(result.status).json(result);
});

router.query('/user', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { userId, botId = null, module = null } = req.body ?? {};

    if (typeof userId !== "string" || !userId.trim()) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Missing or invalid user ID.",
            content: null
        });
    }

    if (
        (botId !== null && (typeof botId !== "string" || !botId.trim())) ||
        (module !== null && (typeof module !== "string" || !module.trim()))
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID or module.",
            content: null
        });
    }

    const result = await getUserUsage(userId, botId, module);
    res.status(result.status).json(result);
});

router.query('/history', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId = null,
        module = null,
        period = "24h",
        groupBy = "total"
    } = req.body ?? {};

    if (
        (botId !== null && (typeof botId !== "string" || !botId.trim())) ||
        (module !== null && (typeof module !== "string" || !module.trim()))
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID or module.",
            content: null
        });
    }

    if (!["24h", "7d", "30d"].includes(period)) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid analytics period.",
            content: null
        });
    }

    if (!["total", "module", "bot"].includes(groupBy)) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid analytics grouping.",
            content: null
        });
    }

    const result = await getUsageHistory(botId, module, period, groupBy);
    res.status(result.status).json(result);
});

router.query('/modules', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const { botId = null } = req.body ?? {};

    if (botId !== null && (typeof botId !== "string" || !botId.trim())) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID.",
            content: null
        });
    }

    const result = await getModuleUsage(botId);
    res.status(result.status).json(result);
});

router.query('/bots', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const result = await getAnalyticsBots();

    res.status(result.status).json(result);
});

router.query('/growth', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId = null,
        period = "24h",
        groupBy = "total"
    } = req.body ?? {};

    if (
        botId !== null &&
        (
            typeof botId !== "string" ||
            !botId.trim()
        )
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID.",
            content: null
        });
    }

    if (
        !["24h", "7d", "30d", "90d", "1y"].includes(period)
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid analytics period.",
            content: null
        });
    }

    if (!["total", "bot"].includes(groupBy)) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid analytics grouping.",
            content: null
        });
    }

    const result = await getGrowth(
        botId,
        period,
        groupBy
    );

    res.status(result.status).json(result);
});

router.query('/performance', jsonParser, async (req, res) => {
    if (!authReq(req, res)) return;

    const {
        botId = null,
        module = null,
        period = "24h",
        metric = "execution"
    } = req.body ?? {};

    if (![
        "execution",
        "acknowledgement",
        "response"
    ].includes(metric)) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid performance metric.",
            content: null
        });
    }

    if (
        (botId !== null &&
            (typeof botId !== "string" ||
                !/^\d{17,20}$/.test(botId))) ||

        (module !== null &&
            (typeof module !== "string" ||
                !module.trim()))
    ) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid bot ID or module.",
            content: null
        });
    }

    if (!["24h", "7d", "30d", "90d"].includes(period)) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "Invalid performance period.",
            content: null
        });
    }

    const result = await getPerformance(
        botId,
        period,
        module,
        metric
    );

    res.status(result.status).json(result);
});

router.mountPath = '/analytics';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router);
    }
};