"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.weixinRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const axios_1 = __importDefault(require("axios"));
const promises_1 = require("fs/promises");
const promises_2 = require("fs/promises");
const hermes_cli_1 = require("../../services/hermes/hermes-cli");
const hermes_profile_1 = require("../../services/hermes/hermes-profile");
const envPath = () => (0, hermes_profile_1.getActiveEnvPath)();
const ILINK_BASE = 'https://ilinkai.weixin.qq.com';
exports.weixinRoutes = new router_1.default();
// GET /api/weixin/qrcode — fetch QR code from Tencent iLink API
exports.weixinRoutes.get('/api/hermes/weixin/qrcode', async (ctx) => {
    try {
        const res = await axios_1.default.get(`${ILINK_BASE}/ilink/bot/get_bot_qrcode`, {
            params: { bot_type: 3 },
            timeout: 15000,
        });
        const data = res.data;
        if (!data || !data.qrcode) {
            ctx.status = 500;
            ctx.body = { error: 'Failed to get QR code' };
            return;
        }
        ctx.body = {
            qrcode: data.qrcode,
            qrcode_url: data.qrcode_img_content,
        };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message || 'Failed to connect to iLink API' };
    }
});
// GET /api/weixin/qrcode/status — poll QR scan status
exports.weixinRoutes.get('/api/hermes/weixin/qrcode/status', async (ctx) => {
    const qrcode = ctx.query.qrcode;
    if (!qrcode) {
        ctx.status = 400;
        ctx.body = { error: 'Missing qrcode parameter' };
        return;
    }
    try {
        const res = await axios_1.default.get(`${ILINK_BASE}/ilink/bot/get_qrcode_status`, {
            params: { qrcode },
            timeout: 35000,
        });
        const data = res.data;
        const status = data?.status || 'wait';
        ctx.body = { status };
        // If confirmed, return credentials so frontend can save them
        if (status === 'confirmed') {
            ctx.body = {
                status: 'confirmed',
                account_id: data.ilink_bot_id,
                token: data.bot_token,
                base_url: data.baseurl,
            };
        }
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message || 'Failed to poll QR status' };
    }
});
// POST /api/weixin/save — save weixin credentials to .env
exports.weixinRoutes.post('/api/hermes/weixin/save', async (ctx) => {
    const { account_id, token, base_url } = ctx.request.body;
    if (!account_id || !token) {
        ctx.status = 400;
        ctx.body = { error: 'Missing account_id or token' };
        return;
    }
    try {
        let raw;
        try {
            raw = await (0, promises_1.readFile)(envPath(), 'utf-8');
        }
        catch {
            raw = '';
        }
        const entries = {
            WEIXIN_ACCOUNT_ID: account_id,
            WEIXIN_TOKEN: token,
        };
        if (base_url)
            entries.WEIXIN_BASE_URL = base_url;
        const lines = raw.split('\n');
        const existingKeys = new Set();
        const result = [];
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('#')) {
                result.push(line);
                continue;
            }
            const eqIdx = trimmed.indexOf('=');
            if (eqIdx !== -1) {
                const key = trimmed.slice(0, eqIdx).trim();
                if (key in entries) {
                    result.push(`${key}=${entries[key]}`);
                    existingKeys.add(key);
                    continue;
                }
            }
            result.push(line);
        }
        for (const [key, val] of Object.entries(entries)) {
            if (!existingKeys.has(key)) {
                result.push(`${key}=${val}`);
            }
        }
        let output = result.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '') + '\n';
        const ep = envPath();
        await (0, promises_1.writeFile)(ep, output, 'utf-8');
        try {
            await (0, promises_2.chmod)(ep, 0o600);
        }
        catch { /* ignore */ }
        await (0, hermes_cli_1.restartGateway)();
        ctx.body = { success: true };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
