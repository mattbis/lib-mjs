// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_string } from '../is/libmjs_is.mjs'

// 3p
// (none)

const exec_file_async= promisify(execFile)

/**
 * Create a repository context for git operations (replaces 3p simple-git).
 */
export function git_repo(repo_path) {
    invariant(is_string(repo_path) && repo_path.length > 0, 'git_repo: repo_path must be a non-empty string')
    return { path: repo_path }
}

/**
 * Execute a git subcommand inside `ctx.path`, returning { ok, stdout, stderr, error }.
 */
export async function git_exec(ctx, args= []) {
    invariant(ctx && is_string(ctx.path) && ctx.path.length > 0, 'git_exec: valid repo ctx required')
    invariant(Array.isArray(args) && args.length > 0, 'git_exec: args must be a non-empty array')
    try {
        var res= await exec_file_async('git', ['-C', ctx.path, ...args], {
            windowsHide: true
        })
        return {
            ok: true,
            stdout: String(res.stdout || '').trim(),
            stderr: String(res.stderr || '').trim(),
            error: null
        }
    }
    catch (error) {
        return {
            ok: false,
            stdout: String(error.stdout || '').trim(),
            stderr: String(error.stderr || '').trim(),
            error
        }
    }
}

/**
 * Initialize a git repository.
 */
export async function git_init(ctx) {
    return await git_exec(ctx, ['init'])
}

/**
 * Stage one or more paths in the repository.
 */
export async function git_add(ctx, paths= '.') {
    var targets= Array.isArray(paths) ? paths : [paths]
    invariant(targets.length > 0, 'git_add: at least one path required')
    return await git_exec(ctx, ['add', ...targets])
}

/**
 * Create a git commit with the given message.
 */
export async function git_commit(ctx, message) {
    invariant(is_string(message) && message.length > 0, 'git_commit: message must be a non-empty string')
    return await git_exec(ctx, ['commit', '-m', message])
}

/**
 * Push commits to a remote and optional branch.
 */
export async function git_push(ctx, remote= 'origin', branch= undefined) {
    invariant(is_string(remote) && remote.length > 0, 'git_push: remote must be a non-empty string')
    var args= ['push', remote]
    if (is_string(branch) && branch.length > 0) {
        args.push(branch)
    }
    return await git_exec(ctx, args)
}

/**
 * Return porcelain working-tree status.
 */
export async function git_status(ctx) {
    return await git_exec(ctx, ['status', '--porcelain'])
}
