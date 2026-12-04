const fs = require("node:fs");
const path = require("node:path");

const file = path.resolve("databases/services.json");

let services = [];

if (fs.existsSync(file)) {
    services = JSON.parse(fs.readFileSync(file, "utf8"));

    if (!Array.isArray(services)) {
        throw new Error("Invalid service registry.");
    }
}

const registerService = function (name, discord = null) {
    const existing = services.find(service =>
        service.name === name
    );

    if (existing) {
        if (!discord) return existing;

        if (
            existing.discord?.botId === discord.botId &&
            existing.discord?.color === discord.color
        ) {
            return existing;
        }
    }

    let service = {
        name,
        registeredAt: Date.now()
    };

    if (existing) {
        service = {
            ...existing
        };
    }

    if (discord) {
        service.discord = discord;
    }

    let updated;

    if (existing) {
        updated = services.map(entry => {
            if (entry.name === name) return service;
            return entry;
        });
    } else {
        updated = [...services, service];
    }

    fs.mkdirSync(path.dirname(file), {
        recursive: true
    });

    fs.writeFileSync(
        file + ".tmp",
        JSON.stringify(updated, null, 4)
    );

    fs.renameSync(file + ".tmp", file);

    services = updated;

    return service;
};

const getServices = function () {
    return services;
};

module.exports = {
    registerService,
    getServices
};