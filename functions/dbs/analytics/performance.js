const {
    hourlyPerformance
} = require("#preload/db/analytics");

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
    transaction
) {
    const [record] = await hourlyPerformance.findOrCreate({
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

module.exports = {
    recordPerformance
};