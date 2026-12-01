const express = require("express");
const { app } = require("#apps/web");
const { authReq } = require("#functions/api/auth");
const { searchR2Gif } = require("#functions/api/s3/gifs");
const { gifs } = require("#preload/aws/s3");

const router = express.Router();

router.query('/search', async (req, res) => {

    if (!authReq(req, res)) return;

    const { category } = req.body;

    if (typeof category !== "string" || !category) {
        return res.status(400).json({
            error: true,
            status: 400,
            title: "Malformed Request",
            desc: "A GIF category is required.",
            content: null,
        });
    }

    const result = searchR2Gif(category);

    if (!result) {
        return res.status(404).json({
            error: true,
            status: 404,
            title: "GIF Not Found",
            desc: "No GIFs found in this category.",
            content: null,
        });
    }

    return res.status(200).json({
        error: false,
        status: 200,
        title: "GIF Found",
        content: result,
    });
});

router.query('/categories', async (req, res) => {

    if (!authReq(req, res)) return;

    return res.status(200).json({
        error: false,
        status: 200,
        title: "GIF Categories",
        content: Object.keys(gifs).sort(),
    });
});

router.mountPath = '/gifs';

module.exports = {
    async execute() {
        app.use('/api/v1' + router.mountPath, router);
    }
};