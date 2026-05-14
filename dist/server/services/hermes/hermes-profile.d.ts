/**
 * Get the active profile's home directory.
 * default → ~/.hermes/
 * other   → ~/.hermes/profiles/{name}/
 */
export declare function getActiveProfileDir(): string;
/**
 * Get the active profile's config.yaml path.
 */
export declare function getActiveConfigPath(): string;
/**
 * Get the active profile's auth.json path.
 */
export declare function getActiveAuthPath(): string;
/**
 * Get the active profile's .env path.
 */
export declare function getActiveEnvPath(): string;
/**
 * Get the active profile name.
 */
export declare function getActiveProfileName(): string;
/**
 * Get profile directory by name.
 * default → ~/.hermes/
 * other   → ~/.hermes/profiles/{name}/
 */
export declare function getProfileDir(name: string): string;
