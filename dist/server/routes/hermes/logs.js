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
exports.logRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const fs_1 = require("fs");
const promises_1 = require("fs/promises");
const path_1 = require("path");
const os_1 = require("os");
const hermesCli = __importStar(require("../../services/hermes/hermes-cli"));
exports.logRoutes = new router_1.default();
const WEBUI_LOG_FILE = (0, path_1.join)((0, os_1.homedir)(), '.hermes-web-ui', 'server.log');
// List available log files
exports.logRoutes.get('/api/hermes/logs', async (ctx) => {
    const files = await hermesCli.listLogFiles();
    if ((0, fs_1.existsSync)(WEBUI_LOG_FILE)) {
        try {
            const stat = (0, fs_1.statSync)(WEBUI_LOG_FILE);
            const size = stat.size > 1024 * 1024
                ? `${(stat.size / 1024 / 1024).toFixed(1)}MB`
                : `${(stat.size / 1024).toFixed(1)}KB`;
            const modified = stat.mtime.toLocaleString();
            files.push({ name: 'webui', size, modified });
        }
        catch { }
    }
    ctx.body = { files };
});
// Parse a single log line into structured entry
function parseLine(line) {
    // Match: 2026-04-11 20:16:16,289 INFO aiohttp.access: message (agent log format)
    let match = line.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3})\s+(DEBUG|INFO|WARNING|ERROR|CRITICAL)\s+(\S+?):\s(.*)$/);
    if (match) {
        return { timestamp: match[1], level: match[2], logger: match[3], message: match[4], raw: line };
    }
    // Match: [Lark] [2026-04-19 18:46:54,864] [INFO] message (gateway log format)
    match = line.match(/^\[(\S+?)\]\s+\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3})\]\s+\[(DEBUG|INFO|WARNING|ERROR|CRITICAL)\]\s(.*)$/);
    if (match) {
        return { timestamp: match[2], level: match[3], logger: match[1], message: match[4], raw: line };
    }
    // Unparseable line — keep as raw entry so nothing is lost
    return { timestamp: '', level: '', logger: '', message: line, raw: line };
}
// Read log lines (parsed)
exports.logRoutes.get('/api/hermes/logs/:name', async (ctx) => {
    const logName = ctx.params.name;
    const lines = ctx.query.lines ? parseInt(ctx.query.lines, 10) : 100;
    const level = ctx.query.level || undefined;
    const session = ctx.query.session || undefined;
    const since = ctx.query.since || undefined;
    // Handle hermes-web-ui's own server log
    if (logName === 'webui') {
        try {
            if (!(0, fs_1.existsSync)(WEBUI_LOG_FILE)) {
                ctx.body = { entries: [] };
                return;
            }
            const content = await (0, promises_1.readFile)(WEBUI_LOG_FILE, 'utf-8');
            const rawLines = content.split('\n');
            const sliced = rawLines.length > lines ? rawLines.slice(-lines) : rawLines;
            const entries = [];
            for (const line of sliced) {
                if (!line.trim())
                    continue;
                entries.push(parseLine(line));
            }
            ctx.body = { entries };
        }
        catch (err) {
            ctx.status = 500;
            ctx.body = { error: err.message };
        }
        return;
    }
    try {
        const content = await hermesCli.readLogs(logName, lines, level, session, since);
        const rawLines = content.split('\n');
        const entries = [];
        for (const line of rawLines) {
            // Skip header lines like "--- ~/.hermes/logs/agent.log (last 100) ---"
            if (line.startsWith('---') || line.trim() === '')
                continue;
            entries.push(parseLine(line));
        }
        ctx.body = { entries };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
