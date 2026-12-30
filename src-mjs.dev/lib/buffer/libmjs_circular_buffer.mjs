// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'

// 3p
// (none)

/**
 * Stateless primitives for a fixed-capacity circular rolling buffer.
 */
export function cbuf_create(limit= undefined) {
    if (limit !== undefined) {
        invariant(Number.isInteger(limit) && limit >= 1, 'cbuf_create: limit must be a positive integer')
    }
    return {
        items: [],
        limit: limit
    }
}

export function cbuf_push(ctx, item) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_push: valid ctx required')
    if (ctx.limit !== undefined && ctx.items.length >= ctx.limit) {
        ctx.items.shift()
    }
    ctx.items.push(item)
    return ctx.items.length
}

export function cbuf_last(ctx) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_last: valid ctx required')
    return ctx.items.length > 0 ? ctx.items[ctx.items.length - 1] : undefined
}

export function cbuf_to_array(ctx) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_to_array: valid ctx required')
    return [...ctx.items]
}

export function cbuf_chunks(ctx, chunk_size= 50) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_chunks: valid ctx required')
    invariant(Number.isInteger(chunk_size) && chunk_size >= 1, 'cbuf_chunks: chunk_size must be a positive integer')
    var batches= []
    for (var i= 0; i < ctx.items.length; i += chunk_size) {
        batches.push(ctx.items.slice(i, i + chunk_size))
    }
    return batches
}

export function cbuf_drain(ctx) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_drain: valid ctx required')
    var copy= [...ctx.items]
    ctx.items.length= 0
    return copy
}

export function cbuf_clear(ctx) {
    invariant(ctx && Array.isArray(ctx.items), 'cbuf_clear: valid ctx required')
    ctx.items.length= 0
}
