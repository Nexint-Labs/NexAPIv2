const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { log } = require('@nexint/lumina/core/log.mjs');

const r2 = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY,
        secretAccessKey: process.env.R2_SECRET_KEY
    }
});

const gifs = Object.create(null);

const execute = async function () {
    const cache = Object.create(null);

    let token = undefined;
    let count = 0;

    while (true) {
        const response = await r2.send(new ListObjectsV2Command({
            Bucket: 'windspring',
            Prefix: 'gifs/',
            ContinuationToken: token
        }));

        const files = response.Contents || [];

        for (const file of files) {
            const key = file.Key;

            if (!key) continue;
            if (!key.toLowerCase().endsWith('.gif')) continue;

            const parts = key.split('/');

            if (parts.length < 3) continue;

            const category = parts[1];

            if (!cache[category]) {
                cache[category] = [];
            }

            cache[category].push(key);
            count++;
        }

        token = response.NextContinuationToken;

        if (!token) break;
    }

    for (const category of Object.keys(gifs)) {
        delete gifs[category];
    }

    for (const category of Object.keys(cache)) {
        gifs[category] = cache[category];
    }

    log.info(`Cached ${count} GIFs across ${Object.keys(gifs).length} categories.`);
};

const close = async function () {
    for (const category of Object.keys(gifs)) {
        delete gifs[category];
    }

    r2.destroy();
};

module.exports = {
    r2,
    gifs,
    execute,
    close
};