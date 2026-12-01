const { gifs } = require('#preload/aws/s3');

const searchR2Gif = function (category) {
    const results = gifs.get(category);

    if (!results?.length) {
        return null;
    }

    const key = results[
        Math.floor(Math.random() * results.length)
    ];

    const path = key.split('/')
        .map(encodeURIComponent)
        .join('/');

    const url = `https://cdn.nexint.org/${path}`;

    return {
        url,
        shortURL: url
    };
};

module.exports = {
    searchR2Gif
};