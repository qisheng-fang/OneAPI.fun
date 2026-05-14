import Router from '@koa/router';
import type { Context, Next } from 'koa';
export declare const proxyRoutes: Router<import("koa").DefaultState, import("koa").DefaultContext>;
export declare function proxyMiddleware(ctx: Context, next: Next): Promise<void>;
