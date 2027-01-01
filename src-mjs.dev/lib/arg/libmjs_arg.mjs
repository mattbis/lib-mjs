// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import { parseArgs } from 'node:util'

// 2p
import { is_plain_object } from '../is/libmjs_is.mjs'

// 3p
// (none)

/**
 * Prototype-pollution-safe option extractor using Object.hasOwn.
 */
export function arg_get_opt(options, key, fallback= undefined) {
    if (options && typeof options === 'object' && Object.hasOwn(options, key)) {
        var val= options[key]
        return val !== undefined ? val : fallback
    }
    return fallback
}

/**
 * Parse CLI arguments via node:util parseArgs with optional int/number coercion.
 * Returns { ok, values, positionals, error }.
 */
export function arg_parse(options_def= {}, config= {}) {
    var normalized= {}
    var numeric_types= {}

    if (is_plain_object(options_def)) {
        for (var [key, def] of Object.entries(options_def)) {
            if (!is_plain_object(def)) continue
            if (def.type === 'int' || def.type === 'number') {
                numeric_types[key]= def.type
                normalized[key]= { ...def, type: 'string' }
            }
            else {
                normalized[key]= def
            }
        }
    }

    try {
        var parsed= parseArgs({
            args: arg_get_opt(config, 'args', undefined),
            options: normalized,
            strict: arg_get_opt(config, 'strict', true),
            allowPositionals: arg_get_opt(config, 'allowPositionals', true)
        })
        var values= { ...parsed.values }
        for (var [num_key, kind] of Object.entries(numeric_types)) {
            if (Object.hasOwn(values, num_key) && values[num_key] !== undefined) {
                var raw= values[num_key]
                var num= kind === 'int' ? Number.parseInt(raw, 10) : Number(raw)
                if (Number.isNaN(num)) {
                    return {
                        ok: false,
                        values: {},
                        positionals: [],
                        error: new TypeError(`Invalid ${kind} value for --${num_key}: ${raw}`)
                    }
                }
                values[num_key]= num
            }
        }
        return {
            ok: true,
            values,
            positionals: parsed.positionals,
            error: null
        }
    }
    catch (error) {
        return {
            ok: false,
            values: {},
            positionals: [],
            error
        }
    }
}
