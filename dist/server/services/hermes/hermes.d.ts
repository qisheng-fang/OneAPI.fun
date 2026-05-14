/**
 * Send an instruction to Hermes Agent via /v1/runs
 */
export declare function sendInstruction(params: {
    input: string | any[];
    instructions?: string;
    conversationHistory?: any[];
    sessionId?: string;
    authToken?: string;
}): Promise<{
    run_id: string;
    status: string;
}>;
/**
 * Get run status (poll /v1/runs/:id if supported)
 */
export declare function getRunStatus(runId: string): Promise<any>;
/**
 * Subscribe to SSE events for a run
 */
export declare function streamRunEvents(runId: string, authToken?: string): AsyncGenerator<any>;
/**
 * Health check
 */
export declare function healthCheck(): Promise<{
    status: string;
    version?: string;
}>;
/**
 * Fetch available models
 */
export declare function fetchModels(): Promise<{
    data: Array<{
        id: string;
    }>;
}>;
type WebhookCallback = (payload: any) => void | Promise<void>;
export declare function onWebhook(callback: WebhookCallback): void;
export declare function emitWebhook(payload: any): void;
export {};
