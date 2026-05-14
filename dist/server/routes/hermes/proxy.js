"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.proxyRoutes = void 0;
exports.proxyMiddleware = proxyMiddleware;
const router_1 = __importDefault(require("@koa/router"));
const proxy_handler_1 = require("./proxy-handler");
exports.proxyRoutes = new router_1.default();
// Proxy unmatched /api/hermes/* and /v1/* to upstream Hermes API
exports.proxyRoutes.all('/api/hermes/{*any}', proxy_handler_1.proxy);
exports.proxyRoutes.all('/v1/{*any}', proxy_handler_1.proxy);
// Also register as middleware so it works reliably with nested .use()
async function proxyMiddleware(ctx, next) {
    if (ctx.path.startsWith('/api/hermes/') || ctx.path.startsWith('/v1/')) {
        return (0, proxy_handler_1.proxy)(ctx);
    }
    await next();
}
