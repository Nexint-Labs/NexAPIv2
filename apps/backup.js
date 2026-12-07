const { log } = require("#functions/core/log.mjs");

const {
    createBackup,
    listBackups,
    pruneBackups
} = require("#functions/backup/createBackup");

const { uploadBackup } = require("#functions/backup/uploadBackup");

let config = require("#config/core/backup");

let timer = null;
let activeBackup = null;
let controller = null;

let lastSuccess = null;
let lastError = null;

let closing = false;

const clearTimer = function () {
    if (timer) {
        clearTimeout(timer);
        timer = null;
    }
};

const schedule = function (delay) {
    clearTimer();

    if (closing || !config.enabled) return;

    timer = setTimeout(async () => {
        timer = null;

        await backup();
    }, Math.max(0, delay));

    timer.unref();
};

const scheduleNext = function () {
    if (closing || !config.enabled) return;

    if (lastError) {
        schedule(config.retryInterval);
        return;
    }

    if (!lastSuccess) {
        schedule(0);
        return;
    }

    const elapsed = Date.now() - lastSuccess;

    schedule(
        Math.max(0, config.interval - elapsed)
    );
};

const backup = async function () {
    if (activeBackup) {
        return activeBackup;
    }

    if (closing || !config.enabled) {
        return null;
    }

    clearTimer();

    controller = new AbortController();

    const currentConfig = config;
    const signal = controller.signal;

    activeBackup = (async function () {
        const start = performance.now();

        try {
            log.info("Creating NexAPI backup...");

            const manifest = await createBackup(
                currentConfig,
                signal
            );

            lastSuccess = manifest.completedAt;
            lastError = null;

            const elapsed =
                (performance.now() - start).toFixed(2);

            log.success(
                `Backup completed in ${elapsed}ms. ` +
                `${manifest.files.length} files saved.`
            );

            if (currentConfig.remote?.enabled) {
                try {
                    const backups = await listBackups(currentConfig);

                    for (const entry of backups) {

                        const uploadSignal = AbortSignal.any([
                            signal,
                            AbortSignal.timeout(30000)
                        ]);

                        const uploaded = await uploadBackup(
                            currentConfig,
                            entry.manifest,
                            uploadSignal
                        );

                        if (uploaded) {
                            log.success(
                                `Uploaded backup ${entry.manifest.id} to R2.`
                            );
                        }
                    }

                } catch (error) {
                    log.error("Failed to upload backups to R2.", error);
                }
            }

            try {
                const removed = await pruneBackups(
                    currentConfig,
                    signal
                );

                if (removed > 0) {
                    log.info(
                        `Pruned ${removed} expired backups.`
                    );
                }
            } catch (error) {
                log.error(
                    "Failed to prune backups.",
                    error
                );
            }

            return manifest;
        } catch (error) {
            lastError = error.message;

            log.error(
                "Failed to create NexAPI backup.",
                error
            );

            return null;
        }
    })();

    try {
        return await activeBackup;
    } finally {
        activeBackup = null;
        controller = null;

        scheduleNext();
    }
};

const execute = async function () {
    closing = false;
    lastError = null;

    if (!config.enabled) {
        log.info("NexAPI backups are disabled.");
        return;
    }

    try {
        const backups = await listBackups(config);

        if (backups.length > 0) {
            lastSuccess =
                backups[0].manifest.completedAt;
        } else {
            lastSuccess = null;
        }

        scheduleNext();

        log.success(
            "NexAPI backup scheduler initialized."
        );
    } catch (error) {
        lastError = error.message;

        log.error(
            "Failed to initialize backup scheduler.",
            error
        );

        schedule(config.retryInterval);
    }
};

const refresh = async function () {
    config = require("#config/core/backup");

    clearTimer();

    if (!activeBackup) {
        scheduleNext();
    }
};

const health = function () {
    if (!config.enabled) return true;

    if (lastError) return false;

    if (!lastSuccess) {
        return activeBackup !== null;
    }

    const age = Date.now() - lastSuccess;

    return age <= (
        config.interval +
        config.retryInterval
    );
};

const close = async function () {
    closing = true;

    clearTimer();

    if (!activeBackup) return;

    log.info(
        "Waiting for active NexAPI backup..."
    );

    const timeout = setTimeout(() => {
        if (controller) {
            controller.abort(
                new Error("Backup shutdown deadline exceeded.")
            );
        }
    }, config.shutdownTimeout);

    try {
        await activeBackup;
    } finally {
        clearTimeout(timeout);
    }
};

const getStatus = function () {
    return {
        enabled: config.enabled,
        running: activeBackup !== null,
        lastSuccess,
        lastError
    };
};

module.exports = {
    execute,
    refresh,
    health,
    close,

    backup,
    getStatus
};