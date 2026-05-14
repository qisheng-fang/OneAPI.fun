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
exports.healthRoutes = void 0;
exports.checkLatestVersion = checkLatestVersion;
exports.startVersionCheck = startVersionCheck;
const router_1 = __importDefault(require("@koa/router"));
const path_1 = require("path");
const fs_1 = require("fs");
const gateways_1 = require("./hermes/gateways");
const hermesCli = __importStar(require("../services/hermes/hermes-cli"));
const config_1 = require("../config");
function getLocalVersion() {
    const candidates = [
        (0, path_1.resolve)(__dirname, '../../../package.json'),
        (0, path_1.resolve)(__dirname, '../../../../package.json'),
    ];
    for (const p of candidates) {
        try {
            return JSON.parse((0, fs_1.readFileSync)(p, 'utf-8')).version;
        }
        catch { }
    }
    return '0.0.0';
}
const LOCAL_VERSION = getLocalVersion();
let cachedLatestVersion = '';
async function checkLatestVersion() {
    try {
        const res = await fetch('https://registry.npmjs.org/hermes-web-ui/latest', {
            signal: AbortSignal.timeout(5000),
            headers: { 'Cache-Control': 'no-cache' },
        });
        if (res.ok) {
            const data = await res.json();
            const latest = data.version || '';
            if (latest && latest !== cachedLatestVersion) {
                cachedLatestVersion = latest;
                if (latest !== LOCAL_VERSION) {
                    console.log(`⬆ New version available: v${LOCAL_VERSION} → v${latest}`);
                }
            }
        }
    }
    catch { }
}
function startVersionCheck() {
    checkLatestVersion();
    setInterval(checkLatestVersion, 60 * 60 * 1000);
}
exports.healthRoutes = new router_1.default();
exports.healthRoutes.get('/health', async (ctx) => {
    const raw = await hermesCli.getVersion();
    const hermesVersion = raw.split('\n')[0].replace('Hermes Agent ', '') || '';
    let gatewayOk = false;
    try {
        const mgr = (0, gateways_1.getGatewayManager)();
        const upstream = mgr?.getUpstream() || config_1.config.upstream;
        const res = await fetch(`${upstream.replace(/\/$/, '')}/health`, {
            signal: AbortSignal.timeout(5000),
        });
        gatewayOk = res.ok;
    }
    catch { }
    ctx.body = {
        status: gatewayOk ? 'ok' : 'error',
        platform: 'hermes-agent',
        version: hermesVersion,
        gateway: gatewayOk ? 'running' : 'stopped',
        webui_version: LOCAL_VERSION,
        webui_latest: cachedLatestVersion,
        webui_update_available: cachedLatestVersion && cachedLatestVersion !== LOCAL_VERSION,
    };
});
