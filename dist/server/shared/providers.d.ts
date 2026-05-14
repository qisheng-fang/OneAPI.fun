/**
 * Provider registry — single source of truth for both frontend and backend.
 * Synced from hermes-agent hermes_cli/models.py _PROVIDER_MODELS.
 */
export interface ProviderPreset {
    label: string;
    value: string;
    base_url: string;
    models: string[];
}
export declare const PROVIDER_PRESETS: ProviderPreset[];
/** Build a Record<providerKey, models[]> for backend lookup */
export declare function buildProviderModelMap(): Record<string, string[]>;
