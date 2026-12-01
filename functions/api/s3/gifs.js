const { gifs } = require('#preload/aws/s3');

const searchR2Gif = function (category) {
    const results = gifs[category];

    if (!results || results.length === 0) {
        return null;
    }

    const index = Math.floor(Math.random() * results.length);
    const key = results[index];

    const parts = key.split('/');

    for (let i = 0; i < parts.length; i++) {
        parts[i] = encodeURIComponent(parts[i]);
    }

    const path = parts.join('/');
    const url = `https://cdn.nexint.ca/${path}`;

    return {
        url: url,
        shortURL: url
    };
};

module.exports = {
    searchR2Gif
};