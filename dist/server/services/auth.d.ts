/**
 * Get or create the auth token. Returns null if auth is disabled.
 */
export declare function getToken(): Promise<string | null>;
/**
 * Koa middleware: check Authorization header for API routes.
 * Skips /health, /webhook, and static file requests.
 */
export declare function authMiddleware(token: string | null): Promise<(ctx: any, next: () => Promise<void>) => Promise<void>>;
