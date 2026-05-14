"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const path_1 = require("path");
const os_1 = require("os");
exports.config = {
    port: parseInt(process.env.PORT || '8648', 10),
    upstream: process.env.UPSTREAM || 'http://127.0.0.1:8642',
    uploadDir: process.env.UPLOAD_DIR || (0, path_1.resolve)((0, os_1.tmpdir)(), 'hermes-uploads'),
    dataDir: (0, path_1.resolve)(__dirname, '..', 'data'),
    corsOrigins: process.env.CORS_ORIGINS || '*',
};
