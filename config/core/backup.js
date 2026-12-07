module.exports = {
    enabled: true,

    source: "databases",
    destination: "backups",

    interval: 60 * 1000,
    retryInterval: 15 * 1000,

    retention: {
        recent: 2,
        daily: 0,
        monthly: 0
    },

    busyTimeout: 5000,
    shutdownTimeout: 10000,

    remote: {
        enabled: true,
        bucket: process.env.BACKUP_R2_BUCKET
    }
};