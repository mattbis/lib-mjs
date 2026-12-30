// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { libmjs_ChalkPack } from './libmjs_ChalkPack.mjs'
import {
    LOG_DEFAULT_OPTIONS,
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

export {
    libmjs_ChalkPack,
    LOG_DEFAULT_OPTIONS,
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
}

export function log_create_logger(options= {}) {
    return new libmjs_ChalkPack(options)
}
