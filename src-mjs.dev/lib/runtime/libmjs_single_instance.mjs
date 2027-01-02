// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import fs_sync from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 2p
import { arg_get_opt } from '../arg/libmjs_arg.mjs'
import { flow_sleep } from '../flow/libmjs_flow.mjs'
import { fs_mkdir } from '../fs/libmjs_fs.mjs'
import { env_app_paths, env_is_node } from '../host/libmjs_env.mjs'
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_function, is_plain_object, is_string } from '../is/libmjs_is.mjs'
import { str_snake_case } from '../str/libmjs_str.mjs'

// 3p
// (none)

function normalize_args(name_or_options, options) {
    if (is_plain_object(name_or_options)) {
        return {
            name: arg_get_opt(name_or_options, 'name', undefined),
            opts: name_or_options
        }
    }
    return {
        name: name_or_options,
        opts: is_plain_object(options) ? options : {}
    }
}

function resolve_instance_name(raw_name) {
    var candidate= raw_name
    if (!is_string(candidate) || candidate.length === 0) {
        candidate= globalThis.process?.argv?.[1] || 'node_runtime'
    }
    if (candidate.startsWith('file://')) {
        try {
            candidate= fileURLToPath(candidate)
        }
        catch {
            // keep original string if URL parsing fails
        }
    }
    var safe= str_snake_case(candidate)
    return safe.length > 0 ? safe : 'node_runtime'
}

/**
 * Resolve the lockfile path for a script or runtime instance name.
 */
export function runtime_lock_path(name_or_options= undefined, options= {}) {
    invariant(env_is_node(), 'runtime_lock_path: requires a Node.js runtime')
    var { name, opts }= normalize_args(name_or_options, options)
    var explicit_path= arg_get_opt(opts, 'lock_path', undefined)
    if (is_string(explicit_path) && explicit_path.length > 0) {
        return path.resolve(explicit_path)
    }

    var safe_name= resolve_instance_name(name)
    var lock_dir= arg_get_opt(opts, 'lock_dir', undefined)
    if (!is_string(lock_dir) || lock_dir.length === 0) {
        lock_dir= env_app_paths(safe_name).temp
    }
    return path.join(path.resolve(lock_dir), `${safe_name}.lock.json`)
}

/**
 * Check whether an OS process ID is currently alive.
 */
export function runtime_pid_alive(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return false
    try {
        globalThis.process.kill(pid, 0)
        return true
    }
    catch (err) {
        return err?.code === 'EPERM'
    }
}

async function read_lock_owner(lock_path) {
    try {
        var raw= await fs.readFile(lock_path, 'utf8')
        if (!raw.trim()) {
            var st= await fs.stat(lock_path)
            if (Date.now() - st.mtimeMs < 500) {
                await flow_sleep(25)
                raw= await fs.readFile(lock_path, 'utf8')
            }
        }
        if (!raw.trim()) return { ok: false, owner: null }
        var parsed= JSON.parse(raw)
        if (!is_plain_object(parsed)) return { ok: false, owner: null }
        return { ok: true, owner: parsed }
    }
    catch (err) {
        if (err?.code === 'ENOENT') return { ok: false, missing: true, owner: null }
        return { ok: false, owner: null }
    }
}

function is_owner_expired(owner, stale_ms) {
    if (!stale_ms || stale_ms <= 0) return false
    var started_ms= Number(owner?.startedMs)
    if (!Number.isFinite(started_ms)) return false
    return (Date.now() - started_ms) > stale_ms
}

/**
 * Inspect the current lock status for a script/runtime without modifying it.
 */
export async function runtime_single_instance_status(name_or_options= undefined, options= {}) {
    invariant(env_is_node(), 'runtime_single_instance_status: requires a Node.js runtime')
    var { name, opts }= normalize_args(name_or_options, options)
    var lock_path= runtime_lock_path(name, opts)
    var stale_ms= Number(arg_get_opt(opts, 'stale_ms', 0)) || 0

    var res= await read_lock_owner(lock_path)
    if (res.missing) {
        return { locked: false, alive: false, stale: false, lockPath: lock_path, owner: null }
    }
    if (!res.ok || !res.owner) {
        return { locked: true, alive: false, stale: true, lockPath: lock_path, owner: null }
    }

    var alive= runtime_pid_alive(res.owner.pid)
    var stale= !alive || is_owner_expired(res.owner, stale_ms)
    return {
        locked: true,
        alive,
        stale,
        lockPath: lock_path,
        owner: res.owner
    }
}

/**
 * Acquire a single-instance lockfile for the current Node.js process.
 * Returns { acquired, reason, lockPath, token, owner, release }.
 */
export async function runtime_single_instance(name_or_options= undefined, options= {}) {
    invariant(env_is_node(), 'runtime_single_instance: requires a Node.js runtime')
    var { name, opts }= normalize_args(name_or_options, options)
    var safe_name= resolve_instance_name(name)
    var lock_path= runtime_lock_path(name, opts)
    var stale_ms= Number(arg_get_opt(opts, 'stale_ms', 0)) || 0
    var reclaim_stale= Boolean(arg_get_opt(opts, 'reclaim_stale', true))
    var auto_release= Boolean(arg_get_opt(opts, 'auto_release', true))
    var handle_signals= Boolean(arg_get_opt(opts, 'handle_signals', false))
    var max_retries= Math.max(1, Number(arg_get_opt(opts, 'max_retries', 3)) || 3)

    await fs_mkdir(path.dirname(lock_path))

    var token= crypto.randomUUID()
    var payload= {
        pid: globalThis.process.pid,
        token,
        name: safe_name,
        startedAt: new Date().toISOString(),
        startedMs: Date.now(),
        hostname: os.hostname(),
        cwd: globalThis.process.cwd(),
        argv: globalThis.process.argv.slice(1)
    }

    for (var attempt= 0; attempt <= max_retries; attempt++) {
        try {
            var fh= await fs.open(lock_path, 'wx')
            try {
                await fh.writeFile(JSON.stringify(payload, null, 2), 'utf8')
            }
            finally {
                await fh.close()
            }
            return create_handle(lock_path, token, payload, auto_release, handle_signals)
        }
        catch (err) {
            if (err?.code !== 'EEXIST') throw err

            var existing= await read_lock_owner(lock_path)
            if (existing.missing) {
                continue
            }

            if (existing.ok && existing.owner) {
                var alive= runtime_pid_alive(existing.owner.pid)
                var expired= is_owner_expired(existing.owner, stale_ms)
                if (alive && !expired) {
                    return {
                        acquired: false,
                        reason: 'already_running',
                        lockPath: lock_path,
                        token: null,
                        owner: existing.owner,
                        release: async () => false
                    }
                }
            }

            if (!reclaim_stale || attempt >= max_retries) {
                return {
                    acquired: false,
                    reason: existing.ok ? 'stale_lock' : 'corrupt_lock',
                    lockPath: lock_path,
                    token: null,
                    owner: existing.owner || null,
                    release: async () => false
                }
            }

            try {
                await fs.unlink(lock_path)
            }
            catch (unlink_err) {
                if (unlink_err?.code !== 'ENOENT') throw unlink_err
            }
        }
    }

    return {
        acquired: false,
        reason: 'lock_contention',
        lockPath: lock_path,
        token: null,
        owner: null,
        release: async () => false
    }
}

function create_handle(lock_path, token, payload, auto_release, handle_signals) {
    var released= false
    var signal_names= ['SIGINT', 'SIGTERM']

    function cleanup_sync() {
        if (released) return false
        released= true
        detach_listeners()
        try {
            var raw= fs_sync.readFileSync(lock_path, 'utf8')
            var parsed= JSON.parse(raw)
            if (parsed?.token === token) {
                fs_sync.unlinkSync(lock_path)
                return true
            }
        }
        catch {
            // ignore missing or unreadable lockfile on exit
        }
        return false
    }

    function on_exit() {
        cleanup_sync()
    }

    function on_signal(signal) {
        cleanup_sync()
        var code= signal === 'SIGINT' ? 130 : 143
        globalThis.process.exit(code)
    }

    function detach_listeners() {
        globalThis.process.removeListener('exit', on_exit)
        if (handle_signals) {
            for (var sig of signal_names) {
                globalThis.process.removeListener(sig, on_signal)
            }
        }
    }

    if (auto_release) {
        globalThis.process.on('exit', on_exit)
    }
    if (handle_signals) {
        for (var sig of signal_names) {
            globalThis.process.on(sig, on_signal)
        }
    }

    async function release() {
        if (released) return false
        released= true
        detach_listeners()
        try {
            var raw= await fs.readFile(lock_path, 'utf8')
            var parsed= JSON.parse(raw)
            if (parsed?.token === token) {
                await fs.unlink(lock_path)
                return true
            }
        }
        catch (err) {
            if (err?.code === 'ENOENT') return false
        }
        return false
    }

    return {
        acquired: true,
        reason: 'acquired',
        lockPath: lock_path,
        token,
        owner: payload,
        release
    }
}

/**
 * Run an async or sync function only if the single-instance lock is acquired.
 * Guarantees lock release in a finally block.
 */
export async function runtime_run_single(name_or_options, fn, options= {}) {
    if (is_function(name_or_options)) {
        options= is_plain_object(fn) ? fn : {}
        fn= name_or_options
        name_or_options= undefined
    }
    invariant(is_function(fn), 'runtime_run_single: fn must be a function')

    var { name, opts }= normalize_args(name_or_options, options)
    var on_locked= arg_get_opt(opts, 'on_locked', undefined)
    var exit_on_locked= Boolean(arg_get_opt(opts, 'exit_on_locked', false))
    var locked_exit_code= Number(arg_get_opt(opts, 'locked_exit_code', 1))

    var lock= await runtime_single_instance(name, opts)
    if (!lock.acquired) {
        if (is_function(on_locked)) {
            await on_locked(lock)
        }
        if (exit_on_locked) {
            globalThis.process.exit(Number.isInteger(locked_exit_code) ? locked_exit_code : 1)
        }
        return {
            acquired: false,
            ran: false,
            value: undefined,
            lock
        }
    }

    try {
        var value= await fn(lock)
        return {
            acquired: true,
            ran: true,
            value,
            lock
        }
    }
    finally {
        await lock.release()
    }
}
