// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// 2p
import { arg_get_opt } from '../arg/libmjs_arg.mjs'
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_string } from '../is/libmjs_is.mjs'

// 3p
// (none)

export const ENV_HOST_TYPES= Object.freeze({
    node: 'node',
    browser: 'browser',
    unknown: 'unknown'
})

export function env_is_node() {
    return typeof globalThis.process !== 'undefined' &&
        Boolean(globalThis.process.versions?.node)
}

export function env_is_browser() {
    return !env_is_node() &&
        typeof globalThis.window !== 'undefined' &&
        typeof globalThis.document !== 'undefined'
}

export function env_is_terminal(stream= globalThis.process?.stdout) {
    return Boolean(env_is_node() && stream?.isTTY)
}

export function env_supports_color(stream= globalThis.process?.stdout) {
    if (!env_is_node()) return false
    var env= globalThis.process.env || Object.create(null)
    if (Object.hasOwn(env, 'NO_COLOR') || env.FORCE_COLOR === '0') return false
    if (env.FORCE_COLOR && env.FORCE_COLOR !== '0') return true
    if (env_is_terminal(stream)) return true
    return Boolean(env.CI && env.TERM !== 'dumb')
}

export function env_host_type(override= undefined) {
    if (override === ENV_HOST_TYPES.node || override === ENV_HOST_TYPES.browser) {
        return override
    }
    if (env_is_node()) return ENV_HOST_TYPES.node
    if (env_is_browser()) return ENV_HOST_TYPES.browser
    return ENV_HOST_TYPES.unknown
}

/**
 * Resolve OS-standard application directories (replaces 3p env-paths).
 */
export function env_app_paths(app_name, options= {}) {
    invariant(is_string(app_name) && app_name.length > 0, 'env_app_paths: app_name must be a non-empty string')
    var suffix= arg_get_opt(options, 'suffix', 'nodejs')
    var name= suffix ? `${app_name}-${suffix}` : app_name
    var home= os.homedir()
    var tmp= os.tmpdir()
    var env= globalThis.process?.env || Object.create(null)
    var platform= globalThis.process?.platform || os.platform()

    if (platform === 'win32') {
        var app_data= env.APPDATA || path.join(home, 'AppData', 'Roaming')
        var local_app_data= env.LOCALAPPDATA || path.join(home, 'AppData', 'Local')
        return {
            data: path.join(local_app_data, name, 'Data'),
            config: path.join(app_data, name, 'Config'),
            cache: path.join(local_app_data, name, 'Cache'),
            log: path.join(local_app_data, name, 'Log'),
            temp: path.join(tmp, name)
        }
    }

    if (platform === 'darwin') {
        var library= path.join(home, 'Library')
        return {
            data: path.join(library, 'Application Support', name),
            config: path.join(library, 'Preferences', name),
            cache: path.join(library, 'Caches', name),
            log: path.join(library, 'Logs', name),
            temp: path.join(tmp, name)
        }
    }

    var xdg_data= env.XDG_DATA_HOME || path.join(home, '.local', 'share')
    var xdg_config= env.XDG_CONFIG_HOME || path.join(home, '.config')
    var xdg_cache= env.XDG_CACHE_HOME || path.join(home, '.cache')
    var xdg_state= env.XDG_STATE_HOME || path.join(home, '.local', 'state')
    return {
        data: path.join(xdg_data, name),
        config: path.join(xdg_config, name),
        cache: path.join(xdg_cache, name),
        log: path.join(xdg_state, name),
        temp: path.join(tmp, name)
    }
}

/**
 * Return a human-readable OS name (replaces 3p os-name).
 */
export function env_os_name(platform= os.platform(), release= os.release()) {
    if (platform === 'win32') {
        var parts= String(release).split('.')
        var major= Number(parts[0])
        var build= Number(parts[2] || 0)
        if (major === 10 && build >= 22000) return 'Windows 11'
        if (major === 10) return 'Windows 10'
        if (major === 6 && Number(parts[1]) === 3) return 'Windows 8.1'
        if (major === 6 && Number(parts[1]) === 2) return 'Windows 8'
        if (major === 6 && Number(parts[1]) === 1) return 'Windows 7'
        return `Windows ${release}`
    }
    if (platform === 'darwin') {
        var darwin_major= Number(String(release).split('.')[0])
        var mac_versions= {
            24: 'macOS Sequoia',
            23: 'macOS Sonoma',
            22: 'macOS Ventura',
            21: 'macOS Monterey',
            20: 'macOS Big Sur'
        }
        return mac_versions[darwin_major] || `macOS (${release})`
    }
    if (platform === 'linux') return 'Linux'
    return `${platform} ${release}`.trim()
}

/**
 * Detect whether the current ESM module is the entrypoint (replaces 3p es-main).
 */
export function env_is_main(import_meta) {
    if (!import_meta || !import_meta.url) return false
    if (typeof import_meta.main === 'boolean') return import_meta.main
    var entry= globalThis.process?.argv?.[1]
    if (!entry) return false
    try {
        var resolved= fs.realpathSync(entry)
        return import_meta.url === pathToFileURL(resolved).href
    }
    catch {
        return false
    }
}
