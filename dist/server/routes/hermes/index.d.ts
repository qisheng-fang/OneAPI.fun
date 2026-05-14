import Router from '@koa/router';
import { proxyMiddleware } from './proxy';
import { setupTerminalWebSocket } from './terminal';
export declare const hermesRoutes: Router<import("koa").DefaultState, import("koa").DefaultContext>;
export { setupTerminalWebSocket, proxyMiddleware };
