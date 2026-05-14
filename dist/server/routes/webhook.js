"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhookRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const hermes_1 = require("../services/hermes/hermes");
exports.webhookRoutes = new router_1.default();
/**
 * POST /webhook — receive callbacks from Hermes Agent
 *
 * Expected body:
 * {
 *   "event": "run.completed" | "job.completed" | ...,
 *   "run_id": "...",
 *   "data": { ... }
 * }
 *
 * TODO: Add signature verification when Hermes supports webhook signing
 */
exports.webhookRoutes.post('/webhook', async (ctx) => {
    const payload = ctx.request.body;
    if (!payload || !payload.event) {
        ctx.status = 400;
        ctx.body = { error: 'Missing event field' };
        return;
    }
    console.log(`[Webhook] Received event: ${payload.event}`);
    // Emit to registered callbacks
    (0, hermes_1.emitWebhook)(payload);
    ctx.body = { ok: true };
});
