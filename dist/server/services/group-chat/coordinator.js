"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseMentions = parseMentions;
exports.buildAgentContext = buildAgentContext;
exports.processMessage = processMessage;
const roomsDb = __importStar(require("./rooms-db"));
const gateways_1 = require("../../routes/hermes/gateways");
// ---------------------------------------------------------------------------
// @mention parsing
// ---------------------------------------------------------------------------
function parseMentions(text) {
    const pattern = /@(\w+)/g;
    const mentions = [];
    let match;
    while ((match = pattern.exec(text)) !== null) {
        mentions.push(match[1]);
    }
    return [...new Set(mentions)];
}
// ---------------------------------------------------------------------------
// Context building
// ---------------------------------------------------------------------------
function buildAgentContext(roomId, agentName, agents, maxMessages = 20) {
    const recentMessages = roomsDb.getRecentContext(roomId, agentName, maxMessages);
    const context = [];
    // Add role prompt
    const agent = agents.find((a) => a.agent_name === agentName);
    if (agent?.role_prompt) {
        context.push({ role: 'system', content: agent.role_prompt });
    }
    else {
        context.push({
            role: 'system',
            content: `You are ${agentName}, participating in a group chat. Respond concisely. You can see messages where you were @mentioned and public messages (no @mentions).`,
        });
    }
    // Convert recent messages (DESC from DB → reverse to ASC chronological)
    for (const msg of recentMessages.reverse()) {
        if (msg.role === 'user') {
            context.push({ role: 'user', content: msg.content });
        }
        else if (msg.role === 'assistant' && msg.agent_name) {
            context.push({ role: 'assistant', content: `[${msg.agent_name}] ${msg.content}` });
        }
    }
    return context;
}
// ---------------------------------------------------------------------------
// Main: process a user message
// ---------------------------------------------------------------------------
async function processMessage(roomId, content, callbacks) {
    const mentions = parseMentions(content);
    const agents = roomsDb.getRoomAgents(roomId);
    if (agents.length === 0)
        return;
    // Determine responding agents
    const respondingAgents = mentions.length > 0
        ? agents.filter((a) => mentions.includes(a.agent_name))
        : agents;
    if (respondingAgents.length === 0)
        return;
    // Store user message
    const round = roomsDb.getLatestRound(roomId);
    roomsDb.addMessage({
        room_id: roomId,
        role: 'user',
        content,
        mentions,
        round,
    });
    // Fan out to agents in parallel
    const tasks = respondingAgents.map((agent) => invokeAgent(roomId, agent, round, content, callbacks).catch(() => { }));
    await Promise.allSettled(tasks);
}
// ---------------------------------------------------------------------------
// Invoke a single agent
// ---------------------------------------------------------------------------
async function invokeAgent(roomId, agent, round, userMessage, callbacks) {
    const agentName = agent.agent_name;
    let upstream = '';
    let apiKey = null;
    try {
        callbacks.onAgentStatus(roomId, agentName, 'thinking');
        // Resolve gateway URL and API key for this agent's profile
        const manager = (0, gateways_1.getGatewayManager)();
        if (!manager)
            throw new Error('GatewayManager not initialized');
        upstream = manager.getUpstream(agent.profile);
        apiKey = manager.getApiKey(agent.profile);
        // Build conversation context
        const agents = roomsDb.getRoomAgents(roomId);
        const context = buildAgentContext(roomId, agentName, agents);
        // Start run via Hermes API Server
        const headers = { 'Content-Type': 'application/json' };
        if (apiKey)
            headers['Authorization'] = `Bearer ${apiKey}`;
        const body = { input: userMessage };
        if (context.length > 0)
            body.conversation_history = context;
        if (agent.session_id)
            body.session_id = agent.session_id;
        const runRes = await fetch(`${upstream}/v1/runs`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(120_000),
        });
        if (!runRes.ok) {
            const errText = await runRes.text();
            throw new Error(`Hermes API error ${runRes.status}: ${errText.slice(0, 200)}`);
        }
        const runData = await runRes.json();
        const runId = runData.run_id || runData.id;
        if (!runId)
            throw new Error('No run_id returned from Hermes API');
        // Persist session_id for subsequent messages
        if (runData.session_id && runData.session_id !== agent.session_id) {
            roomsDb.updateRoomAgentSession(roomId, agentName, runData.session_id);
        }
        callbacks.onAgentStatus(roomId, agentName, 'responding');
        // Stream SSE events
        const sseHeaders = {};
        if (apiKey)
            sseHeaders['Authorization'] = `Bearer ${apiKey}`;
        const sseRes = await fetch(`${upstream}/v1/runs/${runId}/events`, {
            headers: sseHeaders,
            signal: AbortSignal.timeout(300_000),
        });
        if (!sseRes.ok || !sseRes.body) {
            throw new Error(`Failed to stream events: ${sseRes.status}`);
        }
        let fullContent = '';
        const reader = sseRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';
                for (const line of lines) {
                    if (!line.startsWith('data: '))
                        continue;
                    const data = line.slice(6).trim();
                    if (data === '[DONE]')
                        continue;
                    try {
                        const event = JSON.parse(data);
                        if (event.event === 'message.delta' && event.delta) {
                            fullContent += event.delta;
                            callbacks.onDelta(roomId, agentName, event.delta);
                        }
                        if (event.event === 'run.completed' || event.event === 'run.failed') {
                            // If delta contained in completed event
                            if (event.event === 'run.completed' && event.response) {
                                fullContent = event.response;
                            }
                        }
                    }
                    catch {
                        // skip malformed JSON
                    }
                }
            }
        }
        finally {
            reader.releaseLock();
        }
        if (!fullContent)
            fullContent = '(no response)';
        // Store completed response
        const msg = roomsDb.addMessage({
            room_id: roomId,
            role: 'assistant',
            agent_name: agentName,
            content: fullContent,
            round,
        });
        callbacks.onAgentStatus(roomId, agentName, 'done');
        callbacks.onAgentComplete(roomId, agentName, msg);
    }
    catch (err) {
        const errorMsg = err?.message || 'Unknown error';
        callbacks.onAgentStatus(roomId, agentName, 'error');
        callbacks.onAgentError(roomId, agentName, errorMsg);
        roomsDb.addMessage({
            room_id: roomId,
            role: 'system',
            agent_name: agentName,
            content: `Error: ${errorMsg}`,
            round,
        });
    }
}
