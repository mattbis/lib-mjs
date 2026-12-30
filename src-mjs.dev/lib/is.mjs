/**
 * Lightweight type guards and string coercion helpers.
 */

export function isString(value) {
    return typeof value === 'string' || value instanceof String
}

export function isFunction(value) {
    return typeof value === 'function'
}

export function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Format arbitrary log arguments into a single string when text output is needed.
 */
export function formatArgs(args) {
    return args
        .map((arg) => {
            if (isString(arg)) return String(arg)
            if (arg instanceof Error) return arg.stack || `${arg.name}: ${arg.message}`
            if (typeof arg === 'object' && arg !== null) {
                try {
                    return JSON.stringify(arg)
                }
                catch {
                    return String(arg)
                }
            }
            return String(arg)
        })
        .join(' ')
}
