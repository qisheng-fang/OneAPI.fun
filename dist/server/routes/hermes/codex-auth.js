"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.codexAuthRoutes = void 0;
const router_1 = __importDefault(require("@koa/router"));
const crypto_1 = require("crypto");
const path_1 = require("path");
const os_1 = require("os");
const fs_1 = require("fs");
const hermes_profile_1 = require("../../services/hermes/hermes-profile");
// --- OAuth Constants ---
const CODEX_CLIENT_ID = 'app_EMoamEEZ73f0CkXaXp7hrann';
const CODEX_DEVICE_AUTH_URL = 'https://auth.openai.com/api/accounts/deviceauth/usercode';
const CODEX_DEVICE_TOKEN_URL = 'https://auth.openai.com/api/accounts/deviceauth/token';
const CODEX_OAUTH_TOKEN_URL = 'https://auth.openai.com/oauth/token';
const CODEX_DEFAULT_BASE_URL = 'https://chatgpt.com/backend-api/codex';
const CODEX_REDIRECT_URI = 'https://auth.openai.com/deviceauth/callback';
const CODEX_VERIFICATION_URL = 'https://auth.openai.com/codex/device';
const CODEX_HOME = (0, path_1.join)((0, os_1.homedir)(), '.codex');
const POLL_MAX_DURATION = 15 * 60 * 1000; // 15 minutes
const POLL_DEFAULT_INTERVAL = 5000; // 5 seconds
const sessions = new Map();
function cleanupExpiredSessions() {
    const now = Date.now();
    sessions.forEach((session, id) => {
        if (now - session.createdAt > POLL_MAX_DURATION + 60000) {
            sessions.delete(id);
        }
    });
}
function loadAuthJson(authPath) {
    try {
        const raw = (0, fs_1.readFileSync)(authPath, 'utf-8');
        return JSON.parse(raw);
    }
    catch {
        return { version: 1 };
    }
}
function saveAuthJson(authPath, data) {
    data.updated_at = new Date().toISOString();
    const dir = authPath.substring(0, authPath.lastIndexOf('/'));
    if (!(0, fs_1.existsSync)(dir))
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    (0, fs_1.writeFileSync)(authPath, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
}
function saveCodexCliTokens(accessToken, refreshToken) {
    const codexHome = process.env.CODEX_HOME || CODEX_HOME;
    const codexAuthPath = (0, path_1.join)(codexHome, 'auth.json');
    const dir = codexAuthPath.substring(0, codexAuthPath.lastIndexOf('/'));
    if (!(0, fs_1.existsSync)(dir))
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    const data = {
        tokens: { access_token: accessToken, refresh_token: refreshToken },
        last_refresh: new Date().toISOString(),
    };
    (0, fs_1.writeFileSync)(codexAuthPath, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
}
function decodeJwtExp(token) {
    try {
        const parts = token.split('.');
        if (parts.length !== 3)
            return null;
        const payload = Buffer.from(parts[1], 'base64url').toString('utf-8');
        const claims = JSON.parse(payload);
        return typeof claims.exp === 'number' ? claims.exp : null;
    }
    catch {
        return null;
    }
}
// --- Background login worker ---
async function codexLoginWorker(session, authPath) {
    const startTime = Date.now();
    const interval = POLL_DEFAULT_INTERVAL;
    while (Date.now() - startTime < POLL_MAX_DURATION) {
        await new Promise(resolve => setTimeout(resolve, interval));
        if (session.status !== 'pending')
            return;
        try {
            // Step 3: Poll for authorization
            const pollRes = await fetch(CODEX_DEVICE_TOKEN_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    device_auth_id: session.deviceAuthId,
                    user_code: session.userCode,
                }),
                signal: AbortSignal.timeout(10000),
            });
            if (pollRes.status === 200) {
                const pollData = await pollRes.json();
                // Step 4: Exchange authorization code for tokens
                const tokenRes = await fetch(CODEX_OAUTH_TOKEN_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        grant_type: 'authorization_code',
                        code: pollData.authorization_code,
                        redirect_uri: CODEX_REDIRECT_URI,
                        client_id: CODEX_CLIENT_ID,
                        code_verifier: pollData.code_verifier,
                    }).toString(),
                    signal: AbortSignal.timeout(15000),
                });
                if (!tokenRes.ok) {
                    const errText = await tokenRes.text();
                    console.error('[Codex Auth] Token exchange failed:', tokenRes.status, errText);
                    session.status = 'error';
                    session.error = `Token exchange failed: ${tokenRes.status}`;
                    return;
                }
                const tokenData = await tokenRes.json();
                const refreshToken = tokenData.refresh_token || '';
                session.accessToken = tokenData.access_token;
                session.refreshToken = refreshToken;
                session.status = 'approved';
                // Save to auth.json
                const auth = loadAuthJson(authPath);
                if (!auth.providers)
                    auth.providers = {};
                auth.providers['openai-codex'] = {
                    tokens: {
                        access_token: tokenData.access_token,
                        refresh_token: refreshToken,
                    },
                    last_refresh: new Date().toISOString(),
                    auth_mode: 'chatgpt',
                };
                // Add to credential pool
                if (!auth.credential_pool)
                    auth.credential_pool = {};
                auth.credential_pool['openai-codex'] = [{
                        id: `openai-codex-${Date.now()}`,
                        label: 'OpenAI Codex',
                        base_url: CODEX_DEFAULT_BASE_URL,
                        access_token: tokenData.access_token,
                        last_status: null,
                    }];
                saveAuthJson(authPath, auth);
                // Save to ~/.codex/auth.json for CLI sync
                saveCodexCliTokens(tokenData.access_token, refreshToken);
                console.log('[Codex Auth] Login successful');
                return;
            }
            if (pollRes.status === 403 || pollRes.status === 404) {
                // Not yet authorized, keep polling
                continue;
            }
            // Other error status
            console.error('[Codex Auth] Poll failed:', pollRes.status);
            session.status = 'error';
            session.error = `Poll failed: ${pollRes.status}`;
            return;
        }
        catch (err) {
            if (err.name === 'TimeoutError' || err.name === 'AbortError') {
                continue;
            }
            console.error('[Codex Auth] Poll error:', err.message);
            session.status = 'error';
            session.error = err.message;
            return;
        }
    }
    // Timeout
    session.status = 'expired';
}
// --- Routes ---
exports.codexAuthRoutes = new router_1.default();
exports.codexAuthRoutes.post('/api/hermes/auth/codex/start', async (ctx) => {
    try {
        cleanupExpiredSessions();
        // Step 1: Request device code
        const res = await fetch(CODEX_DEVICE_AUTH_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'node-fetch',
            },
            body: JSON.stringify({ client_id: CODEX_CLIENT_ID }),
            signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
            let errorBody = null;
            try {
                errorBody = await res.json();
            }
            catch { /* ignore */ }
            console.error(`[codex-auth] Device code request failed: ${res.status}`, errorBody);
            let errorMessage = `Device code request failed: ${res.status}`;
            if (errorBody?.error?.code === 'unsupported_country_region_territory') {
                errorMessage = 'OpenAI does not support your region. You may need to use a proxy or VPN to access Codex.';
            }
            ctx.status = 502;
            ctx.body = { error: errorMessage, code: errorBody?.error?.code };
            return;
        }
        const data = await res.json();
        const sessionId = (0, crypto_1.randomUUID)();
        const session = {
            id: sessionId,
            userCode: data.user_code,
            deviceAuthId: data.device_auth_id,
            status: 'pending',
            createdAt: Date.now(),
        };
        sessions.set(sessionId, session);
        // Start background worker
        const authPath = (0, hermes_profile_1.getActiveAuthPath)();
        codexLoginWorker(session, authPath).catch(err => {
            console.error('[Codex Auth] Worker error:', err);
            session.status = 'error';
            session.error = err.message;
        });
        ctx.body = {
            session_id: sessionId,
            user_code: data.user_code,
            verification_url: CODEX_VERIFICATION_URL,
            expires_in: 900, // 15 minutes
        };
    }
    catch (err) {
        ctx.status = 500;
        ctx.body = { error: err.message };
    }
});
exports.codexAuthRoutes.get('/api/hermes/auth/codex/poll/:sessionId', async (ctx) => {
    const session = sessions.get(ctx.params.sessionId);
    if (!session) {
        ctx.status = 404;
        ctx.body = { error: 'Session not found' };
        return;
    }
    ctx.body = {
        status: session.status,
        error: session.error || null,
    };
});
exports.codexAuthRoutes.get('/api/hermes/auth/codex/status', async (ctx) => {
    try {
        const authPath = (0, hermes_profile_1.getActiveAuthPath)();
        const auth = loadAuthJson(authPath);
        const tokens = auth.providers?.['openai-codex']?.tokens;
        if (!tokens?.access_token || !auth.providers) {
            ctx.body = { authenticated: false };
            return;
        }
        const codexProvider = auth.providers['openai-codex'];
        // Check if token is expired
        const exp = decodeJwtExp(tokens.access_token);
        if (exp && exp <= Date.now() / 1000 + 120) {
            // Try refresh
            if (tokens.refresh_token) {
                try {
                    const refreshRes = await fetch(CODEX_OAUTH_TOKEN_URL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: new URLSearchParams({
                            grant_type: 'refresh_token',
                            refresh_token: tokens.refresh_token,
                            client_id: CODEX_CLIENT_ID,
                        }).toString(),
                        signal: AbortSignal.timeout(15000),
                    });
                    if (refreshRes.ok) {
                        const newTokens = await refreshRes.json();
                        codexProvider.tokens.access_token = newTokens.access_token;
                        if (newTokens.refresh_token) {
                            codexProvider.tokens.refresh_token = newTokens.refresh_token;
                        }
                        codexProvider.last_refresh = new Date().toISOString();
                        saveAuthJson(authPath, auth);
                        saveCodexCliTokens(newTokens.access_token, newTokens.refresh_token || tokens.refresh_token);
                        // Update credential pool too
                        if (auth.credential_pool?.['openai-codex']?.[0]) {
                            auth.credential_pool['openai-codex'][0].access_token = newTokens.access_token;
                            saveAuthJson(authPath, auth);
                        }
                        ctx.body = { authenticated: true, last_refresh: codexProvider.last_refresh };
                        return;
                    }
                }
                catch {
                    // Refresh failed
                }
            }
            ctx.body = { authenticated: false };
            return;
        }
        ctx.body = {
            authenticated: true,
            last_refresh: codexProvider.last_refresh,
        };
    }
    catch {
        ctx.body = { authenticated: false };
    }
});
