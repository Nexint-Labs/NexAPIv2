const {
    hourlyPerformance,
    hourlyAcknowledgement,
    hourlyResponse
} = require("#preload/db/analytics");
const { Op } = require("sequelize");
const { log } = require("#functions/core/log.mjs");

const durationBuckets = [
    10,
    25,
    50,
    100,
    250,
    500,
    1000,
    2500,
    5000,
    10000,
    30000
];

const getPerformanceModel = function (metric) {
    switch (metric) {
        case "execution":
            return hourlyPerformance;

        case "acknowledgement":
            return hourlyAcknowledgement;

        case "response":
            return hourlyResponse;

        default:
            throw new Error("Invalid performance metric.");
    }
};

const getDurationBucket = function (duration) {
    for (const bucket of durationBuckets) {
        if (duration <= bucket) {
            return String(bucket);
        }
    }

    return "overflow";
};

const recordPerformance = async function (
    botId,
    module,
    hour,
    duration,
    failed,
    transaction,
    metric = "execution"
) {
    const model = getPerformanceModel(metric);

    const [record] = await model.findOrCreate({
        where: {
            botId,
            module,
            hour
        },
        transaction
    });

    const histogram = {
        ...record.histogram
    };

    const bucket = getDurationBucket(duration);

    histogram[bucket] = (histogram[bucket] ?? 0) + 1;

    let minDuration = record.minDuration;
    let maxDuration = record.maxDuration;

    if (minDuration === null || duration < Number(minDuration)) {
        minDuration = duration;
    }

    if (maxDuration === null || duration > Number(maxDuration)) {
        maxDuration = duration;
    }

    let errors = Number(record.errors);

    if (failed) {
        errors += 1;
    }

    await record.update({
        executions: Number(record.executions) + 1,
        errors,
        totalDuration: Number(record.totalDuration) + duration,
        minDuration,
        maxDuration,
        histogram
    }, {
        transaction
    });
};

const createAggregate = function () {
    return {
        executions: 0,
        errors: 0,
        totalDuration: 0,
        minDuration: null,
        maxDuration: null,
        histogram: {}
    };
};

const mergePerformance = function (target, row) {
    target.executions += Number(row.executions);
    target.errors += Number(row.errors);
    target.totalDuration += Number(row.totalDuration);

    if (row.minDuration !== null) {
        const minimum = Number(row.minDuration);

        if (
            target.minDuration === null ||
            minimum < target.minDuration
        ) {
            target.minDuration = minimum;
        }
    }

    if (row.maxDuration !== null) {
        const maximum = Number(row.maxDuration);

        if (
            target.maxDuration === null ||
            maximum > target.maxDuration
        ) {
            target.maxDuration = maximum;
        }
    }

    for (const [bucket, count] of Object.entries(
        row.histogram ?? {}
    )) {
        target.histogram[bucket] =
            (target.histogram[bucket] ?? 0) + Number(count);
    }
};

const getPercentile = function (aggregate, percentile) {
    if (!aggregate.executions) return null;

    const histogram = aggregate.histogram;

    const samples = Object.values(histogram).reduce(
        (total, count) => total + Number(count),
        0
    );

    if (samples !== aggregate.executions) {
        return null;
    }

    const rank = Math.ceil(samples * percentile);

    let cumulative = 0;

    for (const bucket of durationBuckets) {
        cumulative += Number(histogram[bucket] ?? 0);

        if (cumulative >= rank) {
            return bucket;
        }
    }

    return aggregate.maxDuration;
};

const summarizePerformance = function (aggregate) {
    let averageDuration = null;
    let errorRate = null;
    let successRate = null;

    if (aggregate.executions > 0) {
        averageDuration =
            aggregate.totalDuration / aggregate.executions;

        errorRate =
            (aggregate.errors / aggregate.executions) * 100;

        successRate = 100 - errorRate;
    }

    return {
        ...aggregate,
        averageDuration,
        errorRate,
        successRate,
        p50: getPercentile(aggregate, 0.50),
        p95: getPercentile(aggregate, 0.95),
        p99: getPercentile(aggregate, 0.99)
    };
};

const performancePeriods = {
    "24h": 24,
    "7d": 7,
    "30d": 30,
    "90d": 90
};

const getPerformance = async function (
    botId = null,
    period = "24h",
    module = null,
    metric = "execution"
) {
    try {
        const model = getPerformanceModel(metric);

        if (!Object.hasOwn(performancePeriods, period)) {
            return {
                error: true,
                status: 400,
                title: "Malformed Request",
                desc: "Invalid performance period.",
                content: null
            };
        }

        let interval = 86400000;

        if (period === "24h") {
            interval = 3600000;
        }

        const length = performancePeriods[period];
        const now = Date.now();

        const end = Math.floor(now / interval) * interval;
        const start = end - ((length - 1) * interval);

        const where = {
            hour: {
                [Op.between]: [start, now]
            }
        };

        if (botId) {
            where.botId = botId;
        }

        if (module) {
            where.module = module;
        }

        const rows = await model.findAll({
            where,
            attributes: [
                "botId",
                "module",
                "hour",
                "executions",
                "errors",
                "totalDuration",
                "minDuration",
                "maxDuration",
                "histogram"
            ]
        });

        const total = createAggregate();
        const history = [];
        const modules = [];
        const bots = [];

        for (let i = 0; i < length; i++) {
            history.push({
                timestamp: start + (i * interval),
                ...createAggregate()
            });
        }

        for (const row of rows) {
            const index = Math.floor(
                (Number(row.hour) - start) / interval
            );

            if (index < 0 || index >= length) {
                continue;
            }

            mergePerformance(total, row);
            mergePerformance(history[index], row);

            let currentModule = modules.find(
                entry => entry.module === row.module
            );

            if (!currentModule) {
                currentModule = {
                    module: row.module,
                    ...createAggregate()
                };

                modules.push(currentModule);
            }

            mergePerformance(currentModule, row);

            let currentBot = bots.find(
                entry => entry.botId === row.botId
            );

            if (!currentBot) {
                currentBot = {
                    botId: row.botId,
                    ...createAggregate()
                };

                bots.push(currentBot);
            }

            mergePerformance(currentBot, row);
        }

        modules.sort(
            (a, b) => b.executions - a.executions
        );

        bots.sort(
            (a, b) => b.executions - a.executions
        );

        return {
            error: false,
            status: 200,
            title: "Performance Analytics",
            desc: "Successfully retrieved performance analytics.",
            content: {
                botId,
                module,
                metric,
                period,
                interval,
                start,
                end,

                summary: summarizePerformance(total),

                history: history.map(entry => ({
                    ...summarizePerformance(entry),
                    partial: entry.timestamp === end
                })),

                modules: modules.map(entry =>
                    summarizePerformance(entry)
                ),

                bots: bots.map(entry =>
                    summarizePerformance(entry)
                )
            }
        };

    } catch (error) {
        log.error(
            "Failed to retrieve performance analytics.",
            error
        );

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve performance analytics.",
            content: null
        };
    }
};

module.exports = {
    recordPerformance,
    getPerformance
};