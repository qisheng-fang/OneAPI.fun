export interface HermesSessionRow {
    id: string;
    source: string;
    user_id: string | null;
    model: string;
    title: string | null;
    started_at: number;
    ended_at: number | null;
    end_reason: string | null;
    message_count: number;
    tool_call_count: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    reasoning_tokens: number;
    billing_provider: string | null;
    estimated_cost_usd: number;
    actual_cost_usd: number | null;
    cost_status: string;
    preview: string;
    last_active: number;
}
export declare function listSessionSummaries(source?: string, limit?: number): Promise<HermesSessionRow[]>;
