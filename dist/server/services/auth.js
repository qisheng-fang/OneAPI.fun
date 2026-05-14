"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getToken = getToken;
exports.authMiddleware = authMiddleware;
const promises_1 = require("fs/promises");
const path_1 = require("path");
const crypto_1 = require("crypto");
const config_1 = require("../config");
// Token stored in project data directory
const TOKEN_FILE = (0, path_1.join)(config_1.config.dataDir, '.token');
function generateToken() {
    return (0, crypto_1.randomBytes)(32).toString('hex');
}
/**
 * Get or create the auth token. Returns null if auth is disabled.
 */
async function getToken() {
    // Auth can be disabled via env var
    if (process.env.AUTH_DISABLED === '1' || process.env.AUTH_DISABLED === 'true') {
        return null;
    }
    // Custom token via env var
    if (process.env.AUTH_TOKEN) {
        return process.env.AUTH_TOKEN;
    }
    try {
        const token = await (0, promises_1.readFile)(TOKEN_FILE, 'utf-8');
        return token.trim();
    }
    catch {
        // Generate a new token
        const token = generateToken();
        await (0, promises_1.writeFile)(TOKEN_FILE, token + '\n', { mode: 0o600 });
        return token;
    }
}
/**
 * Koa middleware: check Authorization header for API routes.
 * Skips /health, /webhook, and static file requests.
 */
async function authMiddleware(token) {
    return async (ctx, next) => {
        // If auth is disabled, skip
        if (!token) {
            await next();
            return;
        }
        // Skip non-API paths (static files, health check, SPA)
        const path = ctx.path.toLowerCase();
        if (path === '/health' ||
            (!path.startsWith('/api') && !path.startsWith('/v1') && path !== '/webhook' && path !== '/upload')) {
            await next();
            return;
        }
        const auth = ctx.headers.authorization || '';
        const provided = auth.startsWith('Bearer ')
            ? auth.slice(7)
            : ctx.query.token || '';
        if (!provided || provided !== token) {
            ctx.status = 401;
            ctx.set('Content-Type', 'application/json');
            ctx.body = { error: 'Unauthorized' };
            return;
        }
        await next();
    };
}
