"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupTerminalWebSocket = setupTerminalWebSocket;
const ws_1 = require("ws");
const fs_1 = require("fs");
const path_1 = require("path");
const auth_1 = require("../../services/auth");
let pty = null;
function ensureNodePtySpawnHelperExecutable() {
    if (process.platform !== 'darwin')
        return;
    try {
        const nodePtyRoot = (0, path_1.dirname)(require.resolve('node-pty/package.json'));
        const helperCandidates = [
            (0, path_1.join)(nodePtyRoot, 'build', 'Release', 'spawn-helper'),
            (0, path_1.join)(nodePtyRoot, 'build', 'Debug', 'spawn-helper'),
            (0, path_1.join)(nodePtyRoot, 'prebuilds', `${process.platform}-${process.arch}`, 'spawn-helper'),
        ];
        for (const helperPath of helperCandidates) {
            if (!(0, fs_1.existsSync)(helperPath))
                continue;
            try {
                (0, fs_1.accessSync)(helperPath, fs_1.constants.X_OK);
            }
            catch {
                (0, fs_1.chmodSync)(helperPath, 0o755);
                console.log(`[Terminal] Restored execute bit for node-pty helper: ${helperPath}`);
            }
        }
    }
    catch (err) {
        console.warn(`[Terminal] Could not normalize node-pty helper permissions: ${err?.message || err}`);
    }
}
try {
    ensureNodePtySpawnHelperExecutable();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    pty = require('node-pty');
}
catch (err) {
    console.warn(`[Terminal] node-pty failed to load, terminal feature disabled (${err?.message || 'unknown error'})`);
}
// ─── Shell detection ────────────────────────────────────────────
function findShell() {
    const candidates = [
        process.env.SHELL,
        '/bin/zsh',
        '/bin/bash',
        process.platform === 'win32' ? 'powershell.exe' : null,
        process.platform === 'win32' ? 'cmd.exe' : null,
    ].filter(Boolean);
    for (const shell of candidates) {
        if ((0, fs_1.existsSync)(shell))
            return shell;
    }
    return '/bin/bash';
}
function shellName(shell) {
    return shell.split('/').pop() || 'shell';
}
// ─── Helpers ────────────────────────────────────────────────────
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function createSession(shell) {
    const id = generateId();
    let ptyProcess;
    try {
        ptyProcess = pty.spawn(shell, [], {
            name: 'xterm-color',
            cols: 80,
            rows: 24,
            cwd: process.env.HOME || undefined,
        });
    }
    catch (err) {
        throw new Error(`Failed to spawn shell "${shell}": ${err.message}`);
    }
    const session = {
        id,
        pty: ptyProcess,
        shell,
        pid: ptyProcess.pid,
        createdAt: Date.now(),
    };
    return session;
}
// ─── WebSocket server setup ─────────────────────────────────────
function setupTerminalWebSocket(httpServer) {
    if (!pty) {
        console.warn('[Terminal] node-pty not available, skipping terminal WebSocket setup');
        return;
    }
    const wss = new ws_1.WebSocketServer({ noServer: true });
    const defaultShell = findShell();
    httpServer.on('upgrade', async (req, socket, head) => {
        const url = new URL(req.url || '', `http://${req.headers.host}`);
        if (url.pathname !== '/api/hermes/terminal') {
            socket.destroy();
            return;
        }
        // Auth check
        const authToken = await (0, auth_1.getToken)();
        if (authToken) {
            const token = url.searchParams.get('token') || '';
            if (token !== authToken) {
                socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
                socket.destroy();
                return;
            }
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
            wss.emit('connection', ws, req);
        });
    });
    wss.on('connection', (ws) => {
        const conn = {
            sessions: new Map(),
            activeSessionId: null,
            outputBuffers: new Map(),
        };
        // ─── PTY output → WebSocket ──────────────────────────────────
        function attachPtyOutput(session) {
            session.pty.onData((data) => {
                if (ws.readyState !== ws.OPEN)
                    return;
                if (conn.activeSessionId === session.id) {
                    ws.send(data);
                }
                else {
                    // Buffer output for inactive sessions
                    let buf = conn.outputBuffers.get(session.id);
                    if (!buf) {
                        buf = [];
                        conn.outputBuffers.set(session.id, buf);
                    }
                    buf.push(data);
                    // Cap buffer at 1MB to prevent memory issues
                    if (buf.length > 5000) {
                        buf.splice(0, buf.length - 5000);
                    }
                }
            });
            session.pty.onExit(({ exitCode }) => {
                conn.outputBuffers.delete(session.id);
                if (ws.readyState === ws.OPEN) {
                    ws.send(JSON.stringify({ type: 'exited', id: session.id, exitCode }));
                }
                conn.sessions.delete(session.id);
                console.log(`[Terminal] Session ${session.id} exited (pid ${session.pid}, code ${exitCode})`);
            });
        }
        // ─── Message handler ────────────────────────────────────────
        ws.on('message', (raw) => {
            const msg = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
            // JSON control message
            if (msg.charCodeAt(0) === 0x7B) {
                try {
                    const parsed = JSON.parse(msg);
                    handleControl(parsed);
                }
                catch {
                    // Not valid JSON, fall through to raw input
                    writeRaw(msg);
                }
                return;
            }
            writeRaw(msg);
        });
        function writeRaw(data) {
            const session = conn.activeSessionId ? conn.sessions.get(conn.activeSessionId) : null;
            if (session) {
                session.pty.write(data);
            }
        }
        function handleControl(parsed) {
            switch (parsed.type) {
                case 'create': {
                    const shell = parsed.shell || defaultShell;
                    let session;
                    try {
                        session = createSession(shell);
                    }
                    catch (err) {
                        ws.send(JSON.stringify({ type: 'error', message: err.message }));
                        return;
                    }
                    conn.sessions.set(session.id, session);
                    conn.activeSessionId = session.id;
                    attachPtyOutput(session);
                    ws.send(JSON.stringify({
                        type: 'created',
                        id: session.id,
                        pid: session.pid,
                        shell: shellName(shell),
                    }));
                    console.log(`[Terminal] Session created: ${session.id} (${shellName(shell)}, pid ${session.pid})`);
                    break;
                }
                case 'switch': {
                    const { sessionId } = parsed;
                    const session = conn.sessions.get(sessionId);
                    if (!session) {
                        ws.send(JSON.stringify({ type: 'error', message: 'Session not found' }));
                        return;
                    }
                    conn.activeSessionId = sessionId;
                    // Send switched first so frontend mounts the correct terminal
                    ws.send(JSON.stringify({ type: 'switched', id: sessionId }));
                    // Then flush buffered output for this session
                    const buf = conn.outputBuffers.get(sessionId);
                    if (buf && buf.length > 0) {
                        for (const chunk of buf) {
                            ws.send(chunk);
                        }
                        conn.outputBuffers.delete(sessionId);
                    }
                    console.log(`[Terminal] Switched to session ${sessionId}`);
                    break;
                }
                case 'close': {
                    const { sessionId } = parsed;
                    const session = conn.sessions.get(sessionId);
                    if (!session)
                        return;
                    session.pty.kill();
                    conn.sessions.delete(sessionId);
                    conn.outputBuffers.delete(sessionId);
                    if (conn.activeSessionId === sessionId) {
                        // Auto-switch to the first remaining session
                        const remaining = Array.from(conn.sessions.keys());
                        conn.activeSessionId = remaining.length > 0 ? remaining[0] : null;
                    }
                    console.log(`[Terminal] Session closed: ${sessionId}`);
                    break;
                }
                case 'resize': {
                    const session = conn.activeSessionId ? conn.sessions.get(conn.activeSessionId) : null;
                    if (!session)
                        return;
                    const cols = Math.max(1, parsed.cols || 0);
                    const rows = Math.max(1, parsed.rows || 0);
                    try {
                        session.pty.resize(cols, rows);
                    }
                    catch { }
                    break;
                }
            }
        }
        // ─── Cleanup ────────────────────────────────────────────────
        ws.on('close', () => {
            for (const session of Array.from(conn.sessions.values())) {
                try {
                    session.pty.kill();
                }
                catch { }
            }
            conn.sessions.clear();
            console.log(`[Terminal] Connection closed, all sessions killed`);
        });
        ws.on('error', () => {
            for (const session of Array.from(conn.sessions.values())) {
                try {
                    session.pty.kill();
                }
                catch { }
            }
            conn.sessions.clear();
        });
        // ─── Auto-create first session ──────────────────────────────
        let firstSession;
        try {
            firstSession = createSession(defaultShell);
        }
        catch (err) {
            ws.send(JSON.stringify({ type: 'error', message: err.message }));
            console.error(`[Terminal] Failed to create session: ${err.message}`);
            ws.close();
            return;
        }
        conn.sessions.set(firstSession.id, firstSession);
        conn.activeSessionId = firstSession.id;
        attachPtyOutput(firstSession);
        ws.send(JSON.stringify({
            type: 'created',
            id: firstSession.id,
            pid: firstSession.pid,
            shell: shellName(defaultShell),
        }));
        console.log(`[Terminal] First session created: ${firstSession.id} (${shellName(defaultShell)}, pid ${firstSession.pid})`);
    });
    console.log(`[Terminal] WebSocket ready at /terminal (shell: ${defaultShell}, transport: node-pty)`);
}
