// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import fs from 'node:fs/promises'
import path from 'node:path'

// 2p
import { arg_get_opt } from '../arg/libmjs_arg.mjs'
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_function, is_string } from '../is/libmjs_is.mjs'

// 3p
// (none)

/**
 * Check whether a filesystem path exists and is accessible.
 */
export async function fs_exists(target_path) {
    invariant(is_string(target_path) && target_path.length > 0, 'fs_exists: target_path must be a non-empty string')
    try {
        await fs.access(target_path)
        return true
    }
    catch {
        return false
    }
}

/**
 * Check whether a filesystem path is missing.
 */
export async function fs_missing(target_path) {
    return !(await fs_exists(target_path))
}

/**
 * Join path segments cleanly.
 */
export function fs_full_path(...segments) {
    return path.join(...segments)
}

/**
 * Resolve path segments to an absolute path.
 */
export function fs_resolve(...segments) {
    return path.resolve(...segments)
}

/**
 * Ensure a directory exists recursively (replaces 3p make-dir).
 */
export async function fs_mkdir(dir_path) {
    invariant(is_string(dir_path) && dir_path.length > 0, 'fs_mkdir: dir_path must be a non-empty string')
    await fs.mkdir(dir_path, { recursive: true })
    return dir_path
}

/**
 * Read fs.Stats for a target path.
 */
export async function fs_stat(target_path) {
    invariant(is_string(target_path) && target_path.length > 0, 'fs_stat: target_path must be a non-empty string')
    return await fs.stat(target_path)
}

/**
 * Read directory entries as Dirent objects.
 */
export async function fs_dir(dir_path) {
    invariant(is_string(dir_path) && dir_path.length > 0, 'fs_dir: dir_path must be a non-empty string')
    return await fs.readdir(dir_path, { withFileTypes: true })
}

/**
 * Extract normalized file/directory metadata from a path and optional Stats object.
 */
export async function fs_file_metadata(target_path, stat_obj= undefined) {
    invariant(is_string(target_path) && target_path.length > 0, 'fs_file_metadata: target_path must be a non-empty string')
    var s= stat_obj || await fs_stat(target_path)
    return {
        path: target_path,
        size: s.size,
        isDirectory: s.isDirectory(),
        createdAt: s.birthtimeMs,
        modifiedAt: s.mtimeMs,
        accessedAt: s.atimeMs,
        mode: s.mode,
        uid: s.uid,
        gid: s.gid
    }
}

/**
 * Async generator walking directory entries (optionally recursive).
 */
export async function* fs_entries(dir_path, options= {}) {
    invariant(is_string(dir_path) && dir_path.length > 0, 'fs_entries: dir_path must be a non-empty string')
    var recursive= arg_get_opt(options, 'recursive', true)
    var include_dirs= arg_get_opt(options, 'include_dirs', true)
    var filter= arg_get_opt(options, 'filter', undefined)

    var list= await fs_dir(dir_path)
    for (var dirent of list) {
        var entry_path= fs_full_path(dir_path, dirent.name)
        var is_dir= dirent.isDirectory()
        var item= {
            path: entry_path,
            name: dirent.name,
            dirent,
            isDirectory: is_dir,
            isFile: dirent.isFile()
        }

        if (!is_dir || include_dirs) {
            if (!is_function(filter) || filter(item)) {
                yield item
            }
        }

        if (recursive && is_dir) {
            yield* fs_entries(entry_path, options)
        }
    }
}

/**
 * Collect directory entries into an array.
 */
export async function fs_collect_entries(dir_path, options= {}) {
    var results= []
    for await (var entry of fs_entries(dir_path, options)) {
        results.push(entry)
    }
    return results
}
