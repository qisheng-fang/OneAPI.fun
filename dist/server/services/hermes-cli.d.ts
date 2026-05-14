export interface HermesSession {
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
    messages?: any[];
}
/**
 * List sessions from Hermes CLI (without messages)
 */
export declare function listSessions(source?: string, limit?: number): Promise<HermesSession[]>;
/**
 * Get a single session with messages from Hermes CLI
 */
export declare function getSession(id: string): Promise<HermesSession | null>;
/**
 * Delete a session from Hermes CLI
 */
export declare function deleteSession(id: string): Promise<boolean>;
/**
 * Rename a session title via Hermes CLI
 */
export declare function renameSession(id: string, title: string): Promise<boolean>;
export interface LogFileInfo {
    name: string;
    size: string;
    modified: string;
}
/**
 * Get Hermes version
 */
export declare function getVersion(): Promise<string>;
/**
 * Start Hermes gateway (uses launchd/systemd)
 */
export declare function startGateway(): Promise<string>;
/**
 * Start Hermes gateway in background (for WSL where launchd/systemd is unavailable)
 * Uses "hermes gateway run" as a detached background process
 */
export declare function startGatewayBackground(): Promise<number | null>;
/**
 * Restart Hermes gateway
 */
export declare function restartGateway(): Promise<string>;
/**
 * Stop Hermes gateway
 */
export declare function stopGateway(): Promise<string>;
/**
 * List available log files
 */
export declare function listLogFiles(): Promise<LogFileInfo[]>;
/**
 * Read log lines
 */
export declare function readLogs(logName?: string, lines?: number, level?: string, session?: string, since?: string): Promise<string>;
export interface HermesProfile {
    name: string;
    active: boolean;
    model: string;
    gateway: string;
    alias: string;
}
export interface HermesProfileDetail {
    name: string;
    path: string;
    model: string;
    provider: string;
    gateway: string;
    skills: number;
    hasEnv: boolean;
    hasSoulMd: boolean;
}
/**
 * List all profiles
 */
export declare function listProfiles(): Promise<HermesProfile[]>;
/**
 * Get profile details
 */
export declare function getProfile(name: string): Promise<HermesProfileDetail>;
/**
 * Create a new profile
 */
export declare function createProfile(name: string, clone?: boolean): Promise<string>;
/**
 * Delete a profile
 */
export declare function deleteProfile(name: string): Promise<boolean>;
/**
 * Rename a profile
 */
export declare function renameProfile(oldName: string, newName: string): Promise<boolean>;
/**
 * Switch active profile
 */
export declare function useProfile(name: string): Promise<string>;
/**
 * Export profile to archive
 */
export declare function exportProfile(name: string, outputPath?: string): Promise<string>;
/**
 * Run hermes setup --non-interactive --reset to generate default config for current profile
 */
export declare function setupReset(): Promise<string>;
/**
 * Import profile from archive
 */
export declare function importProfile(archivePath: string, name?: string): Promise<string>;
