const { EventEmitter } = require("node:events");

const serviceEvents = new EventEmitter();

serviceEvents.setMaxListeners(0);

const publishServices = function () {
    serviceEvents.emit("update");
};

module.exports = {
    serviceEvents,
    publishServices
};