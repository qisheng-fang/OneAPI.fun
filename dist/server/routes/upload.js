"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const crypto_1 = require("crypto");
const promises_1 = require("fs/promises");
const config_1 = require("../config");
const MAX_UPLOAD_SIZE = 50 * 1024 * 1024; // 50MB
exports.uploadRoutes = new router_1.default();
exports.uploadRoutes.post('/upload', async (ctx) => {
    const contentType = ctx.get('content-type') || '';
    if (!contentType.startsWith('multipart/form-data')) {
        ctx.status = 400;
        ctx.body = { error: 'Expected multipart/form-data' };
        return;
    }
    const boundary = '--' + contentType.split('boundary=')[1];
    if (!boundary || boundary === '--undefined') {
        ctx.status = 400;
        ctx.body = { error: 'Missing boundary' };
        return;
    }
    // Read raw body as Buffer with size limit
    const chunks = [];
    let totalSize = 0;
    for await (const chunk of ctx.req) {
        totalSize += chunk.length;
        if (totalSize > MAX_UPLOAD_SIZE) {
            ctx.status = 413;
            ctx.body = { error: `File too large (max ${MAX_UPLOAD_SIZE / 1024 / 1024}MB)` };
            return;
        }
        chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks);
    const boundaryBuf = Buffer.from(boundary);
    const parts = splitMultipart(raw, boundaryBuf);
    const results = [];
    for (const part of parts) {
        const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
        if (headerEnd === -1)
            continue;
        const headerBuf = part.subarray(0, headerEnd);
        const header = headerBuf.toString('utf-8');
        const data = part.subarray(headerEnd + 4, part.length - 2);
        // Try RFC 5987 filename* first, fall back to filename
        let filename = '';
        const filenameStarMatch = header.match(/filename\*=UTF-8''(.+)/i);
        if (filenameStarMatch) {
            filename = decodeURIComponent(filenameStarMatch[1]);
        }
        else {
            const filenameMatch = header.match(/filename="([^"]+)"/);
            if (!filenameMatch)
                continue;
            filename = filenameMatch[1];
        }
        const ext = filename.includes('.') ? '.' + filename.split('.').pop() : '';
        const savedName = (0, crypto_1.randomBytes)(8).toString('hex') + ext;
        const savedPath = `${config_1.config.uploadDir}/${savedName}`;
        await (0, promises_1.writeFile)(savedPath, data);
        results.push({ name: filename, path: savedPath });
    }
    ctx.body = { files: results };
});
/**
 * Split a multipart Buffer by boundary, returning part Buffers.
 * Avoids string decoding so multi-byte characters (e.g. Chinese filenames) are preserved.
 */
function splitMultipart(raw, boundary) {
    const parts = [];
    let start = 0;
    while (true) {
        const idx = raw.indexOf(boundary, start);
        if (idx === -1)
            break;
        if (start > 0) {
            // Skip the \r\n after boundary
            const partStart = start + 2;
            parts.push(raw.subarray(partStart, idx));
        }
        start = idx + boundary.length;
    }
    return parts;
}
