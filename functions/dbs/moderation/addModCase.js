const {
    modv2,
    moderationCases,
    moderationCounters
} = require("#preload/db/moderation");

const createModerationCase = async function (guildId, moderatorId, type, targetId, reason = null) {
    try {
        const result = await modv2.transaction(async transaction => {

            const [counter] = await moderationCounters.findOrCreate({
                where: { guildId },
                defaults: { lastCaseId: 0 },
                transaction
            });

            await counter.increment("lastCaseId", {
                by: 1,
                transaction
            });

            await counter.reload({ transaction });

            return await moderationCases.create({
                guildId,
                caseId: counter.lastCaseId,
                type,
                targetId,
                moderatorId,
                reason
            }, { transaction });
        });

        return {
            error: false,
            status: 200,
            title: "Moderation Cases",
            desc: `Moderation case #${result.caseId} has been created.`,
            content: result
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Cases",
            desc: "Failed to create moderation case. " + error.name,
            content: null
        };
    }
};

const queryModerationCases = async function (guildId, targetId = null, type = null) {
    try {
        const where = {
            guildId
        };

        if (targetId !== null) {
            where.targetId = targetId;
        }

        if (type !== null) {
            where.type = type;
        }

        const cases = await moderationCases.findAll({
            where,
            order: [["caseId", "DESC"]]
        });

        return {
            error: false,
            status: 200,
            title: "Moderation Cases",
            desc: `Found ${cases.length} moderation cases.`,
            content: cases
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Cases",
            desc: "Failed to query moderation cases. " + error.name,
            content: null
        };
    }
};

const liftModerationCase = async function (userId, guildId, caseId) {
    try {
        const [updated] = await moderationCases.update({
            liftedAt: new Date(),
            liftedBy: userId
        }, {
            where: {
                guildId,
                caseId,
                type: "warn",
                liftedAt: null
            }
        });

        if (!updated) {
            return {
                error: true,
                status: 404,
                title: "Moderation Cases",
                desc: `Active warning case #${caseId} was not found.`,
                content: null
            };
        }

        return {
            error: false,
            status: 200,
            title: "Moderation Cases",
            desc: `Warning case #${caseId} has been lifted.`,
            content: null
        };

    } catch (error) {
        return {
            error: true,
            status: 500,
            title: "Moderation Cases",
            desc: "Failed to lift moderation case. " + error.name,
            content: null
        };
    }
};

module.exports = {
    createModerationCase,
    queryModerationCases,
    liftModerationCase
};