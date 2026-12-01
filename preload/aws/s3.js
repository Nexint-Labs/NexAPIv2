const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const r2 = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY,
        secretAccessKey: process.env.R2_SECRET_KEY
    }
});

const gifs = new Map();

const execute = async function () {
    const cache = new Map();
    let token;
    let count = 0;

    do {
        const response = await r2.send(new ListObjectsV2Command({
            Bucket: 'windspring',
            Prefix: 'gifs/',
            ContinuationToken: token
        }));

        for (const object of response.Contents ?? []) {
            const key = object.Key;

            if (!key || !key.toLowerCase().endsWith('.gif')) {
                continue;
            }

            const parts = key.split('/');

            if (parts.length < 3) {
                continue;
            }

            const category = parts[1];

            if (!cache.has(category)) {
                cache.set(category, []);
            }

            cache.get(category).push(key);
            count++;
        }

        token = response.NextContinuationToken;
    } while (token);

    gifs.clear();

    for (const [category, files] of cache) {
        gifs.set(category, files);
    }

    console.log(`Cached ${count} GIFs across ${gifs.size} categories.`);
};

const close = async function () {
    gifs.clear();
    r2.destroy();
};

module.exports = {
    r2,
    gifs,
    execute,
    close
};