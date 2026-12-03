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

const registerService = function (name) {
    const existing = services.find(service =>
        service.name === name
    );

    if (existing) return existing;

    const service = {
        name,
        registeredAt: Date.now()
    };

    const updated = [...services, service];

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