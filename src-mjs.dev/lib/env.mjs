/**
 * Isomorphic runtime, terminal, and color capability detection.
 */

export function isNode() {
    return typeof globalThis.process !== 'undefined' &&
        Boolean(globalThis.process.versions?.node)
}

export function isBrowser() {
    return !isNode() &&
        typeof globalThis.window !== 'undefined' &&
        typeof globalThis.document !== 'undefined'
}

export function isTerminal(stream = globalThis.process?.stdout) {
    return Boolean(isNode() && stream?.isTTY)
}

export function supportsColor(stream = globalThis.process?.stdout) {
    if (!isNode()) return false
    const env = globalThis.process.env || {}
    if ('NO_COLOR' in env || env.FORCE_COLOR === '0') return false
    if (env.FORCE_COLOR && env.FORCE_COLOR !== '0') return true
    if (isTerminal(stream)) return true
    return Boolean(env.CI && env.TERM !== 'dumb')
}

export function getHostType(override) {
    if (override === 'node' || override === 'browser') return override
    if (isNode()) return 'node'
    if (isBrowser()) return 'browser'
    return 'unknown'
}
