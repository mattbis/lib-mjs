// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
// (none)

// 3p
// (none)

export function is_string(value) {
    return typeof value === 'string' || value instanceof String
}

export function is_function(value) {
    return typeof value === 'function'
}

export function is_plain_object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function is_format_args(args) {
    return args
        .map((arg) => {
            if (is_string(arg)) return String(arg)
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
