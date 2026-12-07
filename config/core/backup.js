module.exports = {
    enabled: true,

    source: "databases",
    destination: "backups",

    interval: 60 * 60 * 1000,
    retryInterval: 5 * 60 * 1000,

    retention: {
        recent: 24,
        daily: 30,
        monthly: 12
    },

    busyTimeout: 5000,
    shutdownTimeout: 10000,

    remote: {
        enabled: true,
        bucket: process.env.BACKUP_R2_BUCKET
    }
};