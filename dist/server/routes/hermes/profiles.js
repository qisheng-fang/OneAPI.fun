"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.profileRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const fs_1 = require("fs");
const promises_1 = require("fs/promises");
const path_1 = require("path");
const os_1 = require("os");
const hermesCli = __importStar(require("../../services/hermes/hermes-cli"));
const gateways_1 = require("./gateways");
exports.profileRoutes = new router_1.default();
// GET /api/profiles - List all profiles
exports.profileRoutes.get('/api/hermes/profiles', async (ctx) => {
    try {
        const profiles = await hermesCli.listProfiles();
        ctx.body = { profiles };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// POST /api/profiles - Create a new profile
exports.profileRoutes.post('/api/hermes/profiles', async (ctx) => {
    const { name, clone } = ctx.request.body;
    if (!name) {
        ctx.status = 400;
        ctx.body = { error: 'Missing profile name' };
        return;
    }
    try {
        const output = await hermesCli.createProfile(name, clone);
        // 创建完成后启动该 profile 的网关
        const mgr = (0, gateways_1.getGatewayManager)();
        if (mgr) {
            try {
                await mgr.start(name);
            }
            catch (err) {
                console.error(`[Profile] Failed to start gateway for ${name}:`, err.message);
            }
        }
        ctx.body = { success: true, message: output.trim() };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// GET /api/profiles/:name - Get profile details
exports.profileRoutes.get('/api/hermes/profiles/:name', async (ctx) => {
    const { name } = ctx.params;
    try {
        const profile = await hermesCli.getProfile(name);
        ctx.body = { profile };
    }
    catch (err) {
        ctx.status = err.message.includes('not found') ? 404 : 500;
        ctx.body = { error: err.message };
    }
});
// DELETE /api/profiles/:name - Delete a profile
exports.profileRoutes.delete('/api/hermes/profiles/:name', async (ctx) => {
    const { name } = ctx.params;
    if (name === 'default') {
        ctx.status = 400;
        ctx.body = { error: 'Cannot delete the default profile' };
        return;
    }
    try {
        // Stop gateway for this profile before deleting
        const mgr = (0, gateways_1.getGatewayManager)();
        if (mgr) {
            try {
                await mgr.stop(name);
            }
            catch { }
        }
        const ok = await hermesCli.deleteProfile(name);
        if (ok) {
            ctx.body = { success: true };
        }
        else {
            ctx.status = 500;
            ctx.body = { error: 'Failed to delete profile' };
        }
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// POST /api/profiles/:name/rename - Rename a profile
exports.profileRoutes.post('/api/hermes/profiles/:name/rename', async (ctx) => {
    const { name } = ctx.params;
    const { new_name } = ctx.request.body;
    if (!new_name) {
        ctx.status = 400;
        ctx.body = { error: 'Missing new_name' };
        return;
    }
    try {
        const ok = await hermesCli.renameProfile(name, new_name);
        if (ok) {
            ctx.body = { success: true };
        }
        else {
            ctx.status = 500;
            ctx.body = { error: 'Failed to rename profile' };
        }
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// PUT /api/profiles/active - Switch active profile
exports.profileRoutes.put('/api/hermes/profiles/active', async (ctx) => {
    const { name } = ctx.request.body;
    if (!name) {
        ctx.status = 400;
        ctx.body = { error: 'Missing profile name' };
        return;
    }
    try {
        // 1. Switch profile only (no gateway stop/restart)
        const output = await hermesCli.useProfile(name);
        await new Promise(r => setTimeout(r, 1000));
        // 2. Update GatewayManager active profile
        const mgr = (0, gateways_1.getGatewayManager)();
        if (mgr) {
            mgr.setActiveProfile(name);
        }
        // 3. Ensure api_server config for new profile
        try {
            const detail = await hermesCli.getProfile(name);
            console.log(`[Profile] detail.path = ${detail.path}`);
            if (!(0, fs_1.existsSync)((0, path_1.join)(detail.path, 'config.yaml'))) {
                // No config.yaml — run setup --reset to create full default config
                try {
                    await hermesCli.setupReset();
                }
                catch { }
            }
            // Create .env if target has none
            const profileEnv = (0, path_1.join)(detail.path, '.env');
            if (!(0, fs_1.existsSync)(profileEnv)) {
                (0, fs_1.writeFileSync)(profileEnv, '# Hermes Agent Environment Configuration\n', 'utf-8');
                console.log(`[Profile] Created .env for: ${detail.path}`);
            }
        }
        catch (err) {
            console.error(`[Profile] Ensure config failed:`, err.message);
        }
        ctx.body = { success: true, message: output.trim() };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// POST /api/profiles/:name/export - Export profile to archive and download
exports.profileRoutes.post('/api/hermes/profiles/:name/export', async (ctx) => {
    const { name } = ctx.params;
    const outputPath = (0, path_1.join)((0, os_1.tmpdir)(), `hermes-profile-${name}.tar.gz`);
    try {
        await hermesCli.exportProfile(name, outputPath);
        if (!(0, fs_1.existsSync)(outputPath)) {
            ctx.status = 500;
            ctx.body = { error: 'Export file not found' };
            return;
        }
        const filename = (0, path_1.basename)(outputPath);
        ctx.set('Content-Disposition', `attachment; filename="${filename}"`);
        ctx.set('Content-Type', 'application/gzip');
        ctx.body = (0, fs_1.createReadStream)(outputPath);
        // Clean up temp file after response ends
        ctx.res.on('finish', () => {
            try {
                (0, fs_1.unlinkSync)(outputPath);
            }
            catch { }
        });
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// POST /api/profiles/import - Import profile from uploaded archive
exports.profileRoutes.post('/api/hermes/profiles/import', async (ctx) => {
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
    const tmpDir = (0, path_1.join)((0, os_1.tmpdir)(), 'hermes-import');
    await (0, promises_1.mkdir)(tmpDir, { recursive: true });
    // Read raw body and parse multipart
    const chunks = [];
    for await (const chunk of ctx.req)
        chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('latin1');
    const parts = body.split(boundary).slice(1, -1);
    let archivePath = '';
    for (const part of parts) {
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1)
            continue;
        const header = part.substring(0, headerEnd);
        const data = part.substring(headerEnd + 4, part.length - 2);
        const filenameMatch = header.match(/filename="([^"]+)"/);
        if (!filenameMatch)
            continue;
        const filename = filenameMatch[1];
        const ext = filename.includes('.') ? '.' + filename.split('.').pop() : '';
        if (!['.gz', '.tar.gz', '.zip', '.tgz'].includes(ext))
            continue;
        archivePath = (0, path_1.join)(tmpDir, filename);
        await (0, promises_1.writeFile)(archivePath, Buffer.from(data, 'binary'));
        break;
    }
    if (!archivePath) {
        ctx.status = 400;
        ctx.body = { error: 'No archive file found (.gz, .zip, .tgz)' };
        return;
    }
    try {
        const result = await hermesCli.importProfile(archivePath);
        // Clean up temp file
        try {
            (0, fs_1.unlinkSync)(archivePath);
        }
        catch { }
        ctx.body = { success: true, message: result.trim() };
    }
    catch (err) {
        try {
            (0, fs_1.unlinkSync)(archivePath);
        }
        catch { }
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
