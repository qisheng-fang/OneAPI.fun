"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.gatewayRoutes = void 0;
exports.setGatewayManager = setGatewayManager;
exports.getGatewayManager = getGatewayManager;
const router_1 = __importDefault(require("@koa/router"));
exports.gatewayRoutes = new router_1.default();
// Get singleton instance — set during bootstrap
let manager = null;
function setGatewayManager(mgr) {
    manager = mgr;
}
function getGatewayManager() {
    return manager;
}
// List all gateway statuses
exports.gatewayRoutes.get('/api/hermes/gateways', async (ctx) => {
    if (!manager) {
        ctx.status = 503;
        ctx.body = { error: 'GatewayManager not initialized' };
        return;
    }
    const gateways = await manager.listAll();
    ctx.body = { gateways };
});
// Start a profile's gateway
exports.gatewayRoutes.post('/api/hermes/gateways/:name/start', async (ctx) => {
    if (!manager) {
        ctx.status = 503;
        ctx.body = { error: 'GatewayManager not initialized' };
        return;
    }
    const { name } = ctx.params;
    try {
        const status = await manager.start(name);
        ctx.body = { success: true, gateway: status };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// Stop a profile's gateway
exports.gatewayRoutes.post('/api/hermes/gateways/:name/stop', async (ctx) => {
    if (!manager) {
        ctx.status = 503;
        ctx.body = { error: 'GatewayManager not initialized' };
        return;
    }
    const { name } = ctx.params;
    try {
        await manager.stop(name);
        ctx.body = { success: true };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
// Check a profile's gateway health
exports.gatewayRoutes.get('/api/hermes/gateways/:name/health', async (ctx) => {
    if (!manager) {
        ctx.status = 503;
        ctx.body = { error: 'GatewayManager not initialized' };
        return;
    }
    const { name } = ctx.params;
    const status = await manager.detectStatus(name);
    ctx.body = { gateway: status };
});
