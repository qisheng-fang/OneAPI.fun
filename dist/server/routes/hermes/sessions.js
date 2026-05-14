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
exports.sessionRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const hermesCli = __importStar(require("../../services/hermes/hermes-cli"));
const sessions_db_1 = require("../../services/hermes/sessions-db");
exports.sessionRoutes = new router_1.default();
// List sessions from Hermes
exports.sessionRoutes.get('/api/hermes/sessions', async (ctx) => {
    const source = ctx.query.source || undefined;
    const limit = ctx.query.limit ? parseInt(ctx.query.limit, 10) : undefined;
    try {
        const sessions = await (0, sessions_db_1.listSessionSummaries)(source, limit && limit > 0 ? limit : 2000);
        ctx.body = { sessions };
        return;
    }
    catch (err) {
        console.warn('[Hermes Session DB] summary query failed, falling back to CLI:', err);
    }
    const sessions = await hermesCli.listSessions(source, limit);
    ctx.body = { sessions };
});
// Get single session with messages
exports.sessionRoutes.get('/api/hermes/sessions/:id', async (ctx) => {
    const session = await hermesCli.getSession(ctx.params.id);
    if (!session) {
        ctx.status = 404;
        ctx.body = { error: 'Session not found' };
        return;
    }
    ctx.body = { session };
});
// Delete session from Hermes
exports.sessionRoutes.delete('/api/hermes/sessions/:id', async (ctx) => {
    const ok = await hermesCli.deleteSession(ctx.params.id);
    if (!ok) {
        ctx.status = 500;
        ctx.body = { error: 'Failed to delete session' };
        return;
    }
    ctx.body = { ok: true };
});
// Rename session
exports.sessionRoutes.post('/api/hermes/sessions/:id/rename', async (ctx) => {
    const { title } = ctx.request.body;
    if (!title || typeof title !== 'string') {
        ctx.status = 400;
        ctx.body = { error: 'title is required' };
        return;
    }
    const ok = await hermesCli.renameSession(ctx.params.id, title.trim());
    if (!ok) {
        ctx.status = 500;
        ctx.body = { error: 'Failed to rename session' };
        return;
    }
    ctx.body = { ok: true };
});
