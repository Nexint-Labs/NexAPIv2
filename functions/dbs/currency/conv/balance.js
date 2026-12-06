const { balance } = require("#preload/db/currency");
const { log } = require("@nexint/lumina/core/log.mjs");

/**
 * Convert name to ID
 * @param {String} name 
 * @returns 
 */
const convNameToID = async function (name) {
    try {
        let balanceUser = await balance.findOne({
            where: { name: name }
        });

        if (balanceUser === null) {

            return {
                error: true,
                status: 404,
                title: "Not Found",
                desc: `Balance user does not exist.`,
                content: null
            }

        }

        return {
            error: false,
            status: 200,
            title: "Balance ID",
            desc: `Balance ID:`,
            content: balanceUser.userId
        }
    } catch (error) {
        // Some error has occured lol
        log.error("A server error has happened while trying to query the balance.", error)
        return {
            error: true,
            status: 500,
            title: "Server Error",
            desc: "The server in question has faced a serious server error.",
            content: null,
        }

    }
};

module.exports = {
    convNameToID
}