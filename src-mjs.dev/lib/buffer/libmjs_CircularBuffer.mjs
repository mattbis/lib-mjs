// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import {
    cbuf_chunks,
    cbuf_clear,
    cbuf_create,
    cbuf_drain,
    cbuf_last,
    cbuf_push,
    cbuf_to_array
} from './libmjs_circular_buffer.mjs'

// 3p
// (none)

/**
 * Thin OOP wrapper delegating to stateless circular buffer primitives.
 */
export class libmjs_CircularBuffer {
    #ctx

    constructor(limit= undefined) {
        this.#ctx= cbuf_create(limit)
    }

    get limit() {
        return this.#ctx.limit
    }

    get length() {
        return this.#ctx.items.length
    }

    push(item) {
        return cbuf_push(this.#ctx, item)
    }

    last() {
        return cbuf_last(this.#ctx)
    }

    to_array() {
        return cbuf_to_array(this.#ctx)
    }

    chunks(chunk_size= 50) {
        return cbuf_chunks(this.#ctx, chunk_size)
    }

    drain() {
        return cbuf_drain(this.#ctx)
    }

    clear() {
        cbuf_clear(this.#ctx)
    }
}
