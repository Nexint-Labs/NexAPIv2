const fs = require("node:fs/promises");
const path = require("node:path");
const { createReadStream } = require("node:fs");
const { createHash, randomUUID } = require("node:crypto");
const sqlite3 = require("sqlite3");

const openDatabase = function (file) {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(
            file,
            sqlite3.OPEN_READONLY,
            error => {
                if (error) {
                    reject(error);
                } else {
                    resolve(db);
                }
            }
        );
    });
};

const closeDatabase = function (db) {
    return new Promise((resolve, reject) => {
        db.close(error => {
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        });
    });
};

const run = function (db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, error => {
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        });
    });
};

const query = function (db, sql) {
    return new Promise((resolve, reject) => {
        db.all(sql, (error, rows) => {
            if (error) {
                reject(error);
            } else {
                resolve(rows);
            }
        });
    });
};

const checkAbort = function (signal) {
    if (signal) {
        signal.throwIfAborted();
    }
};

const backupDatabase = async function (
    source,
    destination,
    busyTimeout,
    signal
) {
    checkAbort(signal);

    const db = await openDatabase(source);

    const interrupt = function () {
        db.interrupt();
    };

    try {
        db.configure("busyTimeout", busyTimeout);

        if (signal) {
            signal.addEventListener(
                "abort",
                interrupt,
                { once: true }
            );
        }

        checkAbort(signal);

        await run(
            db,
            "VACUUM INTO ?",
            [destination]
        );

        checkAbort(signal);
    } finally {
        if (signal) {
            signal.removeEventListener("abort", interrupt);
        }

        await closeDatabase(db);
    }
};

const verifyDatabase = async function (file, signal) {
    checkAbort(signal);

    const db = await openDatabase(file);

    const interrupt = function () {
        db.interrupt();
    };

    try {
        if (signal) {
            signal.addEventListener(
                "abort",
                interrupt,
                { once: true }
            );
        }

        checkAbort(signal);

        const rows = await query(
            db,
            "PRAGMA integrity_check"
        );

        if (
            rows.length !== 1 ||
            rows[0].integrity_check !== "ok"
        ) {
            throw new Error(
                `Integrity check failed: ${file}`
            );
        }

        checkAbort(signal);
    } finally {
        if (signal) {
            signal.removeEventListener("abort", interrupt);
        }

        await closeDatabase(db);
    }
};

const hashFile = async function (file, signal) {
    const hash = createHash("sha256");

    const stream = createReadStream(file, {
        signal
    });

    for await (const chunk of stream) {
        hash.update(chunk);
    }

    return hash.digest("hex");
};

const getFileInfo = async function (
    directory,
    name,
    signal
) {
    const file = path.join(directory, name);
    const stat = await fs.stat(file);

    return {
        name,
        size: stat.size,
        sha256: await hashFile(file, signal)
    };
};

const createBackup = async function (config, signal) {
    const source = path.resolve(config.source);
    const destination = path.resolve(config.destination);

    const startedAt = Date.now();

    const id =
        new Date(startedAt)
            .toISOString()
            .replace(/[:.]/g, "-") +
        "-" +
        randomUUID().slice(0, 8);

    const temporary = path.join(
        destination,
        `.pending-${id}`
    );

    const final = path.join(destination, id);

    await fs.mkdir(destination, {
        recursive: true,
        mode: 0o700
    });

    await fs.mkdir(temporary, {
        mode: 0o700
    });

    const manifest = {
        version: 1,
        id,
        startedAt,
        completedAt: null,
        files: []
    };

    try {
        const entries = await fs.readdir(source, {
            withFileTypes: true
        });

        let databaseCount = 0;

        for (const entry of entries) {
            checkAbort(signal);

            if (!entry.isFile()) continue;
            if (!entry.name.endsWith(".sqlite")) continue;

            const original = path.join(
                source,
                entry.name
            );

            const snapshot = path.join(
                temporary,
                entry.name
            );

            await backupDatabase(
                original,
                snapshot,
                config.busyTimeout,
                signal
            );

            await verifyDatabase(snapshot, signal);

            manifest.files.push(
                await getFileInfo(
                    temporary,
                    entry.name,
                    signal
                )
            );

            databaseCount++;
        }

        if (databaseCount === 0) {
            throw new Error(
                "No SQLite databases were found."
            );
        }

        // Copy the service registry if it exists.
        for (const entry of entries) {
            if (!entry.isFile()) continue;
            if (entry.name !== "services.json") continue;

            checkAbort(signal);

            const registry = await fs.readFile(
                path.join(source, entry.name),
                "utf8"
            );

            const parsed = JSON.parse(registry);

            if (!Array.isArray(parsed)) {
                throw new Error(
                    "Invalid service registry."
                );
            }

            await fs.writeFile(
                path.join(temporary, entry.name),
                registry,
                { mode: 0o600 }
            );

            manifest.files.push(
                await getFileInfo(
                    temporary,
                    entry.name,
                    signal
                )
            );
        }

        checkAbort(signal);

        manifest.completedAt = Date.now();

        await fs.writeFile(
            path.join(temporary, "manifest.json"),
            JSON.stringify(manifest, null, 4),
            { mode: 0o600 }
        );

        checkAbort(signal);

        // Publish only a fully completed snapshot.
        await fs.rename(temporary, final);

        return manifest;
    } catch (error) {
        await fs.rm(temporary, {
            recursive: true,
            force: true
        }).catch(() => {});

        throw error;
    }
};

const listBackups = async function (config) {
    const destination = path.resolve(config.destination);

    await fs.mkdir(destination, {
        recursive: true,
        mode: 0o700
    });

    const entries = await fs.readdir(destination, {
        withFileTypes: true
    });

    const backups = [];

    for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith(".")) continue;

        const directory = path.join(
            destination,
            entry.name
        );

        try {
            const manifest = JSON.parse(
                await fs.readFile(
                    path.join(directory, "manifest.json"),
                    "utf8"
                )
            );

            if (manifest.version !== 1) continue;
            if (manifest.id !== entry.name) continue;

            if (
                !Number.isSafeInteger(manifest.completedAt) ||
                manifest.completedAt <= 0
            ) {
                continue;
            }

            if (
                !Array.isArray(manifest.files) ||
                manifest.files.length === 0
            ) {
                continue;
            }

            backups.push({
                directory,
                manifest
            });
        } catch {
            // Ignore incomplete or invalid snapshots.
        }
    }

    backups.sort((a, b) => {
        return (
            b.manifest.completedAt -
            a.manifest.completedAt
        );
    });

    return backups;
};

const pruneBackups = async function (config, signal) {
    const backups = await listBackups(config);

    const keep = new Set();
    const days = new Set();
    const months = new Set();

    const now = Date.now();

    const dailyCutoff =
        now - config.retention.daily * 86400000;

    const monthlyCutoff = new Date(now);

    monthlyCutoff.setUTCDate(1);
    monthlyCutoff.setUTCHours(0, 0, 0, 0);

    monthlyCutoff.setUTCMonth(
        monthlyCutoff.getUTCMonth() -
        config.retention.monthly + 1
    );

    for (let i = 0; i < backups.length; i++) {
        const backup = backups[i];

        const timestamp = backup.manifest.completedAt;
        const date = new Date(timestamp).toISOString();

        const day = date.slice(0, 10);
        const month = date.slice(0, 7);

        // Always preserve at least the newest snapshot.
        if (i === 0 || i < config.retention.recent) {
            keep.add(backup.directory);
        }

        if (
            config.retention.daily > 0 &&
            timestamp >= dailyCutoff &&
            !days.has(day) &&
            days.size < config.retention.daily
        ) {
            days.add(day);
            keep.add(backup.directory);
        }

        if (
            config.retention.monthly > 0 &&
            timestamp >= monthlyCutoff.getTime() &&
            !months.has(month) &&
            months.size < config.retention.monthly
        ) {
            months.add(month);
            keep.add(backup.directory);
        }
    }

    let removed = 0;

    for (const backup of backups) {
        checkAbort(signal);

        if (keep.has(backup.directory)) continue;

        await fs.rm(backup.directory, {
            recursive: true,
            force: true
        });

        removed++;
    }

    return removed;
};

module.exports = {
    createBackup,
    listBackups,
    pruneBackups
};