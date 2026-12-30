// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import {
    LOG_METHODS,
    LOG_VERSION,
    log_br,
    log_configure,
    log_create,
    log_host_type,
    log_kv,
    log_write,
    log_write_batch,
    log_write_last
} from './libmjs_logger.mjs'

// 3p
// (none)

/**
 * Thin OOP wrapper delegating to stateless libmjs_logger primitives.
 */
export class libmjs_ChalkPack {
    static VERSION= LOG_VERSION
    static METHODS= LOG_METHODS

    #ctx

    constructor(options= {}) {
        this.#ctx= log_create(options)
        this.#bind_methods()
    }

    get id() {
        return this.#ctx.id
    }

    get buffer() {
        return this.#ctx.buffer
    }

    host_type(val) {
        return log_host_type(this.#ctx, val)
    }

    configure(options= {}) {
        log_configure(this.#ctx, options)
        return this
    }

    br(count= 1) {
        return log_br(this.#ctx, count)
    }

    kv(entries, options= {}) {
        return log_kv(this.#ctx, entries, options)
    }

    log(level= 'info', args= [], call_options= {}) {
        return log_write(this.#ctx, level, args, call_options)
    }

    write_last(file_path= undefined) {
        return log_write_last(this.#ctx, file_path)
    }

    write_batch(file_path= undefined, options= {}) {
        return log_write_batch(this.#ctx, file_path, options)
    }

    #bind_methods() {
        for (var [name, def] of Object.entries(LOG_METHODS)) {
            var fn= ((level_name) => (...args) => log_write(this.#ctx, level_name, args))(name)
            this[name]= fn
            for (var alias of def.a) {
                this[alias]= fn
            }
        }
    }
}
