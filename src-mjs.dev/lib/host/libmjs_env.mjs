// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
// (none)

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
