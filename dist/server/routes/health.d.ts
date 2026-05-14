import Router from '@koa/router';
export declare function checkLatestVersion(): Promise<void>;
export declare function startVersionCheck(): void;
export declare const healthRoutes: Router<import("koa").DefaultState, import("koa").DefaultContext>;
