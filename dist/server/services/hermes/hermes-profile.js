"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getActiveProfileDir = getActiveProfileDir;
exports.getActiveConfigPath = getActiveConfigPath;
exports.getActiveAuthPath = getActiveAuthPath;
exports.getActiveEnvPath = getActiveEnvPath;
exports.getActiveProfileName = getActiveProfileName;
exports.getProfileDir = getProfileDir;
const path_1 = require("path");
const os_1 = require("os");
const fs_1 = require("fs");
const HERMES_BASE = (0, path_1.resolve)((0, os_1.homedir)(), '.hermes');
/**
 * Get the active profile's home directory.
 * default → ~/.hermes/
 * other   → ~/.hermes/profiles/{name}/
 */
function getActiveProfileDir() {
    const activeFile = (0, path_1.join)(HERMES_BASE, 'active_profile');
    try {
        const name = (0, fs_1.readFileSync)(activeFile, 'utf-8').trim();
        if (name && name !== 'default') {
            const dir = (0, path_1.join)(HERMES_BASE, 'profiles', name);
            if ((0, fs_1.existsSync)(dir))
                return dir;
        }
    }
    catch { }
    return HERMES_BASE;
}
/**
 * Get the active profile's config.yaml path.
 */
function getActiveConfigPath() {
    return (0, path_1.join)(getActiveProfileDir(), 'config.yaml');
}
/**
 * Get the active profile's auth.json path.
 */
function getActiveAuthPath() {
    return (0, path_1.join)(getActiveProfileDir(), 'auth.json');
}
/**
 * Get the active profile's .env path.
 */
function getActiveEnvPath() {
    return (0, path_1.join)(getActiveProfileDir(), '.env');
}
/**
 * Get the active profile name.
 */
function getActiveProfileName() {
    const activeFile = (0, path_1.join)(HERMES_BASE, 'active_profile');
    try {
        const name = (0, fs_1.readFileSync)(activeFile, 'utf-8').trim();
        return name || 'default';
    }
    catch {
        return 'default';
    }
}
/**
 * Get profile directory by name.
 * default → ~/.hermes/
 * other   → ~/.hermes/profiles/{name}/
 */
function getProfileDir(name) {
    if (!name || name === 'default')
        return HERMES_BASE;
    const dir = (0, path_1.join)(HERMES_BASE, 'profiles', name);
    return (0, fs_1.existsSync)(dir) ? dir : HERMES_BASE;
}
