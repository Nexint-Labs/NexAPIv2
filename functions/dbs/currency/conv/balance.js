const { balance } = require("#preload/db/currency");
const { userUsage } = require("#preload/db/analytics");
const { log } = require("@nexint/lumina/core/log.mjs");

/**
 * Convert name to ID
 * @param {String} name
 * @returns
 */
const convNameToID = async function (name) {
    try {
        // Search Discord usernames first.
        const analyticsUser = await userUsage.findOne({
            where: { name: name },
            order: [["lastUsed", "DESC"]]
        });

        let userId = analyticsUser?.userId ?? null;

        // Fall back to currency display names.
        if (userId === null) {
            const balanceUsers = await balance.findAll({
                where: { name: name },
                limit: 2
            });

            if (balanceUsers.length > 1) {
                return {
                    error: true,
                    status: 409,
                    title: "Ambiguous User",
                    desc: "Multiple users have this name. Use their ID instead.",
                    content: null
                };
            }

            userId = balanceUsers[0]?.userId ?? null;
        }

        if (userId === null) {
            return {
                error: true,
                status: 404,
                title: "Not Found",
                desc: "User does not exist.",
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Balance ID",
            desc: "Balance ID:",
            content: userId
        };

    } catch (error) {
        log.error(
            "A server error has happened while trying to resolve a user.",
            error
        );

        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "The server in question has faced a serious server error.",
            content: null
        };
    }
};

module.exports = {
    convNameToID
};