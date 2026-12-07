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

let lastRemoteSuccess = null;
let lastRemoteError = null;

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

        await backup(false);
    }, Math.max(0, delay));

    timer.unref();
};

const scheduleNext = function () {
    if (closing || !config.enabled) return;

    if (lastError || !lastSuccess) {
        if (lastError) {
            schedule(config.retryInterval);
        } else {
            schedule(0);
        }

        return;
    }

    const elapsed = Date.now() - lastSuccess;
    const nextLocal = Math.max(
        0,
        config.interval - elapsed
    );

    if (config.remote?.enabled) {
        if (lastRemoteError) {
            schedule(
                Math.min(
                    nextLocal,
                    config.retryInterval
                )
            );

            return;
        }

        if (!lastRemoteSuccess) {
            schedule(0);
            return;
        }
    }

    schedule(nextLocal);
};

/**
 * Upload all pending backups to R2.
 */
const syncRemoteBackups = async function (
    currentConfig,
    signal
) {
    try {
        const backups = await listBackups(currentConfig);

        let uploadError = null;

        for (const entry of backups) {
            signal.throwIfAborted();

            try {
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
            } catch (error) {
                signal.throwIfAborted();

                uploadError = error.message || String(error);

                log.error(
                    `Failed to upload backup ${entry.manifest.id} to R2.`,
                    error
                );
            }
        }

        if (uploadError) {
            lastRemoteError = uploadError;
            return false;
        }

        if (backups.length === 0) {
            throw new Error("No local backups available for upload.");
        }

        lastRemoteSuccess = Date.now();
        lastRemoteError = null;

        return true;
    } catch (error) {
        lastRemoteError = error.message || String(error);

        log.error(
            "Failed to synchronize backups with R2.",
            error
        );

        return false;
    }
};

/**
 * Create a backup and synchronize remote backups.
 *
 * Manual calls always create a local snapshot.
 * Scheduled calls only create one when required.
 */
const backup = async function (forceLocal = true) {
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

        let manifest = null;

        try {
            if (
                forceLocal ||
                lastError ||
                !lastSuccess ||
                Date.now() - lastSuccess >= currentConfig.interval
            ) {
                log.info("Creating NexAPI backup...");

                manifest = await createBackup(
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
            }
        } catch (error) {
            lastError = error.message || String(error);

            log.error(
                "Failed to create NexAPI backup.",
                error
            );
        }

        if (signal.aborted) {
            return manifest;
        }

        let remoteSuccess = true;

        if (currentConfig.remote?.enabled) {
            remoteSuccess = await syncRemoteBackups(
                currentConfig,
                signal
            );
        }

        // Preserve pending backups until remote synchronization
        // succeeds. Local-only backups retain normal pruning.
        if (remoteSuccess && !signal.aborted) {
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
        }

        return manifest;
    })();

    try {
        return await activeBackup;
    } finally {
        activeBackup = null;
        controller = null;

        // A refresh may have changed the remote configuration
        // while the backup was running.
        if (currentConfig !== config) {
            lastRemoteSuccess = null;
            lastRemoteError = null;
        }

        scheduleNext();
    }
};

const execute = async function () {
    closing = false;
    lastError = null;

    lastRemoteSuccess = null;
    lastRemoteError = null;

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
        lastError = error.message || String(error);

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

    lastRemoteSuccess = null;
    lastRemoteError = null;

    if (!activeBackup) {
        scheduleNext();
    }
};

const health = function () {
    if (!config.enabled) return true;

    if (lastError) return false;

    if (config.remote?.enabled) {
        if (lastRemoteError) return false;
        if (!lastRemoteSuccess) return false;

        const remoteAge = Date.now() - lastRemoteSuccess;

        if (
            remoteAge >
            config.interval + config.retryInterval
        ) {
            return false;
        }
    }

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
        lastError,

        remoteEnabled: Boolean(config.remote?.enabled),
        lastRemoteSuccess,
        lastRemoteError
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