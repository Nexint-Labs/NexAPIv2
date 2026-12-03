const config = require("#config/settings/user");

const resolveSettings = function (stored = {}) {
    const settings = {};

    for (const key in config) {
        settings[key] = stored[key] ?? config[key].default;
    }

    return settings;
};

const validateSettings = function (settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
        return false;
    }

    for (const key in settings) {
        const definition = config[key];

        if (!definition?.type) {
            return false;
        }

        if (typeof settings[key] !== definition.type) {
            return false;
        }
    }

    return true;
};

module.exports = { resolveSettings, validateSettings };