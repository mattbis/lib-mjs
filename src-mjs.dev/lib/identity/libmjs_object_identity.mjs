// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
// (none)

// 3p
// (none)

function canonicalize_primitive(value) {
    if (value === null) return 'null'
    var kind= typeof value
    if (kind === 'undefined') return 'undefined'
    if (kind === 'boolean') return value ? 'true' : 'false'
    if (kind === 'number') {
        if (Number.isNaN(value)) return 'number:NaN'
        if (Object.is(value, -0)) return 'number:-0'
        return `number:${String(value)}`
    }
    if (kind === 'bigint') return `bigint:${value.toString()}`
    if (kind === 'string') return `string:${JSON.stringify(value)}`
    if (kind === 'symbol') {
        var global_key= Symbol.keyFor(value)
        if (global_key !== undefined) {
            return `symbol:for:${JSON.stringify(global_key)}`
        }
        return `symbol:${JSON.stringify(value.description ?? '')}`
    }
    if (kind === 'function') {
        return `function:${value.name || 'anonymous'}`
    }
    return `${kind}:${String(value)}`
}

function canonicalize_value(value, stack) {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
        return canonicalize_primitive(value)
    }
    if (typeof value === 'function') {
        return canonicalize_primitive(value)
    }

    var ancestor_idx= stack.indexOf(value)
    if (ancestor_idx !== -1) {
        return `cycle:${stack.length - ancestor_idx}`
    }

    stack.push(value)
    try {
        if (value instanceof Date) {
            var ms= value.getTime()
            return Number.isNaN(ms) ? 'date:Invalid' : `date:${value.toISOString()}`
        }

        if (value instanceof RegExp) {
            return `regexp:${JSON.stringify(value.source)}/${value.flags}`
        }

        if (value instanceof Error) {
            return `error:${value.name}:${JSON.stringify(value.message)}`
        }

        if (Array.isArray(value)) {
            var parts= new Array(value.length)
            for (var i= 0; i < value.length; i++) {
                parts[i]= Object.hasOwn(value, i) ? canonicalize_value(value[i], stack) : 'hole'
            }
            return `[${parts.join(',')}]`
        }

        if (value instanceof Set) {
            var set_items= []
            for (var item of value) {
                set_items.push(canonicalize_value(item, stack))
            }
            set_items.sort()
            return `set:{${set_items.join(',')}}`
        }

        if (value instanceof Map) {
            var map_items= []
            for (var [k, v] of value) {
                map_items.push(`${canonicalize_value(k, stack)}=>${canonicalize_value(v, stack)}`)
            }
            map_items.sort()
            return `map:{${map_items.join(',')}}`
        }

        if (value instanceof ArrayBuffer) {
            var bytes= Array.from(new Uint8Array(value))
            return `arraybuffer:[${bytes.join(',')}]`
        }

        if (ArrayBuffer.isView(value)) {
            var view_name= value.constructor?.name || 'TypedArray'
            var raw_bytes= Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
            return `${view_name}:[${raw_bytes.join(',')}]`
        }

        var proto= Object.getPrototypeOf(value)
        var ctor_name= proto && proto !== Object.prototype ? value.constructor?.name : ''
        var tag= ctor_name ? `${ctor_name}:` : 'obj:'

        var keys= Object.keys(value).sort()
        var entries= keys.map((k) => `${JSON.stringify(k)}:${canonicalize_value(value[k], stack)}`)
        return `${tag}{${entries.join(',')}}`
    }
    finally {
        stack.pop()
    }
}

/**
 * Canonicalize any JavaScript value or object graph into a deterministic identity string.
 */
export function identity_of(value) {
    return canonicalize_value(value, [])
}

/**
 * Alias for identity_of(value), matching the object-identity API.
 */
export function identify(value) {
    return identity_of(value)
}

/**
 * Compare two values for deep structural equality via their canonical identities.
 */
export function identity_equal(a, b) {
    return identity_of(a) === identity_of(b)
}
