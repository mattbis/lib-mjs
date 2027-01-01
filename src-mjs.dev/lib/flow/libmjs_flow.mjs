// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import { performance } from 'node:perf_hooks'

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_function } from '../is/libmjs_is.mjs'

// 3p
// (none)

/**
 * Execute a sync or async function safely, returning { ok, value, error }.
 */
export async function flow_try(fn, on_error= undefined) {
    invariant(is_function(fn), 'flow_try: fn must be a function')
    try {
        return { ok: true, value: await fn(), error: null }
    }
    catch (error) {
        if (is_function(on_error)) {
            await on_error(error)
        }
        return { ok: false, value: undefined, error }
    }
}

/**
 * Sleep for `ms` milliseconds.
 */
export async function flow_sleep(ms= 1000) {
    if (ms > 0) {
        await new Promise((resolve) => setTimeout(resolve, ms))
    }
}

/**
 * High-resolution monotonic timestamp in milliseconds.
 */
export function flow_now() {
    return performance.now()
}

/**
 * Elapsed milliseconds since `start_ms` (from flow_now()).
 */
export function flow_elapsed(start_ms) {
    invariant(typeof start_ms === 'number' && !Number.isNaN(start_ms), 'flow_elapsed: start_ms must be a number')
    return Math.max(0, performance.now() - start_ms)
}

/**
 * Format a duration in milliseconds as mm:ss.SSS.
 */
export function flow_format_duration(ms) {
    var total_ms= Math.max(0, Math.floor(Number(ms) || 0))
    var minutes= Math.floor(total_ms / 60000)
    var seconds= Math.floor((total_ms % 60000) / 1000)
    var millis= total_ms % 1000
    var mm= String(minutes).padStart(2, '0')
    var ss= String(seconds).padStart(2, '0')
    var sss= String(millis).padStart(3, '0')
    return `${mm}:${ss}.${sss}`
}

/**
 * Format a Date or epoch ms as YYYY-MM-DD-HH:mm:ss.
 */
export function flow_format_timestamp(date_or_ms= Date.now()) {
    var d= date_or_ms instanceof Date ? date_or_ms : new Date(date_or_ms)
    var pad2= (n) => String(n).padStart(2, '0')
    var yyyy= d.getFullYear()
    var mm= pad2(d.getMonth() + 1)
    var dd= pad2(d.getDate())
    var hh= pad2(d.getHours())
    var min= pad2(d.getMinutes())
    var ss= pad2(d.getSeconds())
    return `${yyyy}-${mm}-${dd}-${hh}:${min}:${ss}`
}
