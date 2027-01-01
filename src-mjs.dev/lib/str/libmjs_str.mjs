// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import path from 'node:path'

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_string } from '../is/libmjs_is.mjs'

// 3p
// (none)

/**
 * Convert a string into a filesystem-safe snake_case identifier.
 */
export function str_snake_case(str) {
    invariant(is_string(str), 'str_snake_case: str must be a string')
    return String(str)
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
}

/**
 * Build a safe snake_case filename from a resolved path and optional extension.
 */
export function str_safe_filename(file_path, ext= '') {
    invariant(is_string(file_path) && file_path.length > 0, 'str_safe_filename: file_path must be a non-empty string')
    var base= str_snake_case(path.resolve(file_path))
    if (!ext) return base
    var clean_ext= ext.startsWith('.') ? ext.slice(1) : ext
    return `${base}.${clean_ext}`
}
