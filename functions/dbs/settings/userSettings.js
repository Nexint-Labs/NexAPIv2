const config = require("#config/settings/user");
const { settingsDB, userSettings } = require("#preload/db/settings");
const { Transaction } = require("sequelize");
const { getOptOut } = require("#functions/dbs/optOut/optOutUser");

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

const getUserSettings = async function (userId) {
    try {
        const optedOut = await getOptOut(userId);

        if (optedOut.error) {
            return optedOut;
        }

        if (optedOut.content !== false) {
            return {
                error: false,
                status: 200,
                title: "User Settings",
                desc: "Retrieved default user settings.",
                content: resolveSettings()
            };
        }

        const row = await userSettings.findByPk(userId);

        return {
            error: false,
            status: 200,
            title: "User Settings",
            desc: "Retrieved user settings.",
            content: resolveSettings(row?.settings)
        };
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to retrieve user settings.",
            content: null
        };
    }
};

const setUserSettings = async function (userId, settings) {
    if (!validateSettings(settings)) {
        return {
            error: true,
            status: 400,
            title: "Invalid Settings",
            desc: "One or more settings are invalid.",
            content: null
        };
    }

    try {
        const optedOut = await getOptOut(userId);

        if (optedOut.error) {
            return optedOut;
        }

        if (optedOut.content !== false) {
            return {
                error: true,
                status: 403,
                title: "Opted Out",
                desc: "You must opt in to save user settings.",
                content: null
            };
        }

        return await settingsDB.transaction(async transaction => {
            const row = await userSettings.findByPk(userId, {
                transaction
            });

            const updated = {
                ...row?.settings,
                ...settings
            };

            await userSettings.upsert({
                userId,
                settings: updated
            }, {
                transaction
            });

            return {
                error: false,
                status: 200,
                title: "User Settings",
                desc: "Updated user settings.",
                content: resolveSettings(updated)
            };
        });
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to update user settings.",
            content: null
        };
    }
};

const delUserSettings = async function (userId) {
    try {
        await userSettings.destroy({
            where: { userId }
        });

        return {
            error: false,
            status: 200,
            title: "User Settings",
            desc: "Reset user settings.",
            content: resolveSettings()
        };
    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "Failed to reset user settings.",
            content: null
        };
    }
};

module.exports = {
    resolveSettings,
    validateSettings,
    getUserSettings,
    setUserSettings,
    delUserSettings
};