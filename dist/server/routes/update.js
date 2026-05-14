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
exports.updateRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
exports.updateRoutes = new router_1.default();
exports.updateRoutes.post('/api/hermes/update', async (ctx) => {
    const isWin = process.platform === 'win32';
    const cmd = isWin
        ? 'cmd /c npm install -g hermes-web-ui@latest'
        : 'npm install -g hermes-web-ui@latest';
    try {
        const { execSync } = await Promise.resolve().then(() => __importStar(require('child_process')));
        const output = execSync(cmd, {
            encoding: 'utf-8',
            timeout: 120000,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        ctx.body = { success: true, message: output.trim() };
        setTimeout(() => {
            const { spawn } = require('child_process');
            spawn(isWin ? 'cmd' : 'sh', isWin ? ['/c', 'hermes-web-ui restart'] : ['-c', 'hermes-web-ui restart'], {
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
            }).unref();
            process.exit(0);
        }, 2000);
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { success: false, message: err.stderr || err.message };
    }
});
