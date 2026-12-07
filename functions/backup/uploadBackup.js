const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");

const {
    S3Client,
    PutObjectCommand,
    HeadObjectCommand
} = require("@aws-sdk/client-s3");

const uploadBackup = async function (config, manifest, signal) {

    const r2 = new S3Client({
        region: "auto",
        endpoint: process.env.BACKUP_R2_ENDPOINT,
        credentials: {
            accessKeyId: process.env.BACKUP_R2_ACCESS_KEY,
            secretAccessKey: process.env.BACKUP_R2_SECRET_KEY
        }
    });

    const bucket = config.remote.bucket;
    const directory = path.join(config.destination, manifest.id);
    const manifestKey = `${manifest.id}/manifest.json`;

    try {

        // Skip backups already uploaded.
        try {
            await r2.send(new HeadObjectCommand({
                Bucket: bucket,
                Key: manifestKey
            }), { abortSignal: signal });

            return false;

        } catch (error) {
            if (error.$metadata?.httpStatusCode !== 404) {
                throw error;
            }
        }

        // Upload each database.
        for (const file of manifest.files) {

            signal.throwIfAborted();

            const data = await fs.readFile(
                path.join(directory, file.name)
            );

            const hash = createHash("sha256")
                .update(data)
                .digest("hex");

            if (hash !== file.sha256) {
                throw new Error(`Invalid checksum: ${file.name}`);
            }

            await r2.send(new PutObjectCommand({
                Bucket: bucket,
                Key: `${manifest.id}/${file.name}`,
                Body: data
            }), { abortSignal: signal });
        }

        // Upload manifest last to mark completion.
        await r2.send(new PutObjectCommand({
            Bucket: bucket,
            Key: manifestKey,
            Body: JSON.stringify(manifest, null, 4),
            ContentType: "application/json"
        }), { abortSignal: signal });

        return true;

    } finally {
        r2.destroy();
    }
};

module.exports = {
    uploadBackup
};