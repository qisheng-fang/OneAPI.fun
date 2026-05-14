"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendInstruction = sendInstruction;
exports.getRunStatus = getRunStatus;
exports.streamRunEvents = streamRunEvents;
exports.healthCheck = healthCheck;
exports.fetchModels = fetchModels;
exports.onWebhook = onWebhook;
exports.emitWebhook = emitWebhook;
const config_1 = require("../../config");
const UPSTREAM = config_1.config.upstream.replace(/\/$/, '');
/**
 * Send an instruction to Hermes Agent via /v1/runs
 */
async function sendInstruction(params) {
    const headers = {
        'Content-Type': 'application/json',
    };
    if (params.authToken) {
        headers['Authorization'] = `Bearer ${params.authToken}`;
    }
    const body = { input: params.input };
    if (params.instructions)
        body.instructions = params.instructions;
    if (params.conversationHistory)
        body.conversation_history = params.conversationHistory;
    if (params.sessionId)
        body.session_id = params.sessionId;
    const res = await fetch(`${UPSTREAM}/v1/runs`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Hermes API error ${res.status}: ${text}`);
    }
    return res.json();
}
/**
 * Get run status (poll /v1/runs/:id if supported)
 */
async function getRunStatus(runId) {
    const res = await fetch(`${UPSTREAM}/v1/runs/${runId}`);
    if (!res.ok) {
        throw new Error(`Failed to get run status: ${res.status}`);
    }
    return res.json();
}
/**
 * Subscribe to SSE events for a run
 */
async function* streamRunEvents(runId, authToken) {
    const headers = {};
    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }
    const res = await fetch(`${UPSTREAM}/v1/runs/${runId}/events`, { headers });
    if (!res.ok || !res.body) {
        throw new Error(`Failed to stream run events: ${res.status}`);
    }
    const reader = res.body.getReader();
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
                if (line.startsWith('data: ')) {
                    const data = line.slice(6).trim();
                    if (data === '[DONE]')
                        return;
                    try {
                        const event = JSON.parse(data);
                        yield event;
                        if (event.event === 'run.completed' || event.event === 'run.failed')
                            return;
                    }
                    catch { /* skip malformed lines */ }
                }
            }
        }
    }
    finally {
        reader.releaseLock();
    }
}
/**
 * Health check
 */
async function healthCheck() {
    const res = await fetch(`${UPSTREAM}/health`);
    return res.json();
}
/**
 * Fetch available models
 */
async function fetchModels() {
    const res = await fetch(`${UPSTREAM}/v1/models`);
    return res.json();
}
const webhookCallbacks = [];
function onWebhook(callback) {
    webhookCallbacks.push(callback);
}
function emitWebhook(payload) {
    for (const cb of webhookCallbacks) {
        const result = cb(payload);
        if (result && typeof result.catch === 'function') {
            result.catch((err) => console.error('Webhook callback error:', err));
        }
    }
}
