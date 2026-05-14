"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRoom = createRoom;
exports.listRooms = listRooms;
exports.getRoom = getRoom;
exports.updateRoom = updateRoom;
exports.deleteRoom = deleteRoom;
exports.addRoomAgent = addRoomAgent;
exports.removeRoomAgent = removeRoomAgent;
exports.getRoomAgents = getRoomAgents;
exports.updateRoomAgentSession = updateRoomAgentSession;
exports.addMessage = addMessage;
exports.getRoomMessages = getRoomMessages;
exports.getLatestRound = getLatestRound;
exports.getRecentContext = getRecentContext;
const os_1 = require("os");
const path_1 = require("path");
// ---------------------------------------------------------------------------
// Database singleton
// ---------------------------------------------------------------------------
const SQLITE_AVAILABLE = (() => {
    const [major, minor] = process.versions.node.split('.').map(Number);
    return major > 22 || (major === 22 && minor >= 5);
})();
function dbPath() {
    return (0, path_1.join)((0, os_1.homedir)(), '.hermes-web-ui', 'rooms.db');
}
let _db = null;
function getDb() {
    if (_db)
        return _db;
    if (!SQLITE_AVAILABLE) {
        throw new Error('Group chat requires Node.js >= 22.5 for SQLite support');
    }
    const { DatabaseSync } = require('node:sqlite');
    const dir = (0, path_1.join)((0, os_1.homedir)(), '.hermes-web-ui');
    const { mkdirSync } = require('fs');
    mkdirSync(dir, { recursive: true });
    _db = new DatabaseSync(dbPath(), { open: true });
    _db.exec('PRAGMA journal_mode=WAL');
    _db.exec('PRAGMA foreign_keys=ON');
    initSchema(_db);
    return _db;
}
function initSchema(db) {
    db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      settings TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_agents (
      room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      agent_name TEXT NOT NULL,
      profile TEXT NOT NULL,
      session_id TEXT DEFAULT '',
      role_prompt TEXT DEFAULT '',
      PRIMARY KEY (room_id, agent_name)
    );

    CREATE TABLE IF NOT EXISTS room_messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      agent_name TEXT DEFAULT '',
      content TEXT NOT NULL,
      mentions TEXT DEFAULT '[]',
      round INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_room_messages_room
      ON room_messages(room_id, created_at);
  `);
}
// ---------------------------------------------------------------------------
// Room CRUD
// ---------------------------------------------------------------------------
function createRoom(name) {
    const db = getDb();
    const now = Date.now();
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO rooms (id, name, settings, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, name, '{}', now, now);
    return { id, name, settings: '{}', created_at: now, updated_at: now };
}
function listRooms() {
    const db = getDb();
    return db.prepare('SELECT * FROM rooms ORDER BY updated_at DESC').all();
}
function getRoom(roomId) {
    const db = getDb();
    return db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
}
function updateRoom(roomId, updates) {
    const db = getDb();
    const sets = [];
    const values = [];
    if (updates.name !== undefined) {
        sets.push('name = ?');
        values.push(updates.name);
    }
    if (updates.settings !== undefined) {
        sets.push('settings = ?');
        values.push(updates.settings);
    }
    if (sets.length === 0)
        return false;
    sets.push('updated_at = ?');
    values.push(Date.now());
    values.push(roomId);
    const result = db.prepare(`UPDATE rooms SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return result.changes > 0;
}
function deleteRoom(roomId) {
    const db = getDb();
    db.prepare('DELETE FROM room_messages WHERE room_id = ?').run(roomId);
    db.prepare('DELETE FROM room_agents WHERE room_id = ?').run(roomId);
    const result = db.prepare('DELETE FROM rooms WHERE id = ?').run(roomId);
    return result.changes > 0;
}
// ---------------------------------------------------------------------------
// Room Agents
// ---------------------------------------------------------------------------
function addRoomAgent(roomId, agent) {
    const db = getDb();
    const row = db.prepare('INSERT OR IGNORE INTO room_agents (room_id, agent_name, profile, session_id, role_prompt) VALUES (?, ?, ?, ?, ?)').run(roomId, agent.agent_name, agent.profile, '', agent.role_prompt || '');
    if (row.changes === 0)
        return null;
    return getRoomAgent(roomId, agent.agent_name);
}
function removeRoomAgent(roomId, agentName) {
    const db = getDb();
    const result = db.prepare('DELETE FROM room_agents WHERE room_id = ? AND agent_name = ?')
        .run(roomId, agentName);
    return result.changes > 0;
}
function getRoomAgents(roomId) {
    const db = getDb();
    return db.prepare('SELECT * FROM room_agents WHERE room_id = ?').all(roomId);
}
function getRoomAgent(roomId, agentName) {
    const db = getDb();
    return db.prepare('SELECT * FROM room_agents WHERE room_id = ? AND agent_name = ?')
        .get(roomId, agentName);
}
function updateRoomAgentSession(roomId, agentName, sessionId) {
    const db = getDb();
    db.prepare('UPDATE room_agents SET session_id = ? WHERE room_id = ? AND agent_name = ?')
        .run(sessionId, roomId, agentName);
}
// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------
function addMessage(msg) {
    const db = getDb();
    const id = crypto.randomUUID();
    const now = Date.now();
    const mentions = msg.mentions ? JSON.stringify(msg.mentions) : '[]';
    const round = msg.round ?? getLatestRound(msg.room_id);
    db.prepare('INSERT INTO room_messages (id, room_id, role, agent_name, content, mentions, round, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, msg.room_id, msg.role, msg.agent_name || '', msg.content, mentions, round, now);
    // Update room timestamp
    db.prepare('UPDATE rooms SET updated_at = ? WHERE id = ?').run(now, msg.room_id);
    return { id, room_id: msg.room_id, role: msg.role, agent_name: msg.agent_name || '', content: msg.content, mentions, round, created_at: now };
}
function getRoomMessages(roomId, limit = 100, offset = 0) {
    const db = getDb();
    return db.prepare('SELECT * FROM room_messages WHERE room_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?').all(roomId, limit, offset);
}
function getLatestRound(roomId) {
    const db = getDb();
    const row = db.prepare('SELECT MAX(round) as max_round FROM room_messages WHERE room_id = ?')
        .get(roomId);
    return (row?.max_round ?? -1) + 1;
}
/**
 * Get recent context messages relevant to a specific agent.
 * Returns messages where:
 *   - mentions is empty (public message, no @mentions)
 *   - mentions includes agentName
 *   - message is FROM this agent
 */
function getRecentContext(roomId, agentName, limit = 20) {
    const db = getDb();
    return db.prepare(`
    SELECT * FROM room_messages
    WHERE room_id = ?
      AND (
        json_array_length(mentions) = 0
        OR agent_name = ?
        OR mentions LIKE ?
      )
    ORDER BY created_at DESC
    LIMIT ?
  `).all(roomId, agentName, `%"${agentName}"%`, limit);
}
