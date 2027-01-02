// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

// 2p
import {
    runtime_lock_path,
    runtime_pid_alive,
    runtime_run_single,
    runtime_single_instance,
    runtime_single_instance_status
} from '../src-mjs.dev/lib/runtime/libmjs_single_instance.mjs'

// 3p
// (none)

function run_node_eval(code, env_extra= {}) {
    return new Promise((resolve, reject) => {
        var child= spawn(process.execPath, ['--input-type=module', '-e', code], {
            cwd: process.cwd(),
            env: { ...process.env, ...env_extra },
            stdio: ['ignore', 'pipe', 'pipe']
        })
        var stdout= ''
        var stderr= ''
        child.stdout.on('data', (d) => { stdout+= d.toString() })
        child.stderr.on('data', (d) => { stderr+= d.toString() })
        child.on('error', reject)
        child.on('close', (code_num) => resolve({ code: code_num, stdout, stderr }))
    })
}

test('runtime: lock path resolution and pid alive check', async () => {
    assert.equal(runtime_pid_alive(process.pid), true)
    assert.equal(runtime_pid_alive(-1), false)
    assert.equal(runtime_pid_alive(0), false)
    assert.equal(runtime_pid_alive(1.5), false)

    var tmp_dir= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-lock-path-'))
    try {
        var p1= runtime_lock_path('my-script', { lock_dir: tmp_dir })
        assert.equal(p1, path.join(tmp_dir, 'my_script.lock.json'))

        var p2= runtime_lock_path({ lock_path: path.join(tmp_dir, 'custom.lock') })
        assert.equal(p2, path.join(tmp_dir, 'custom.lock'))
    }
    finally {
        await fs.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('runtime: single instance acquire, reject duplicate, status, and release', async () => {
    var tmp_dir= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-single-'))
    try {
        var opts= { lock_dir: tmp_dir }
        var status_before= await runtime_single_instance_status('job-a', opts)
        assert.equal(status_before.locked, false)

        var lock1= await runtime_single_instance('job-a', opts)
        assert.equal(lock1.acquired, true)
        assert.equal(lock1.reason, 'acquired')
        assert.equal(lock1.owner.pid, process.pid)
        assert.ok(lock1.token)

        var status_during= await runtime_single_instance_status('job-a', opts)
        assert.equal(status_during.locked, true)
        assert.equal(status_during.alive, true)
        assert.equal(status_during.stale, false)

        var lock2= await runtime_single_instance('job-a', opts)
        assert.equal(lock2.acquired, false)
        assert.equal(lock2.reason, 'already_running')
        assert.equal(lock2.owner.token, lock1.token)

        assert.equal(await lock1.release(), true)
        assert.equal(await lock1.release(), false)

        var status_after= await runtime_single_instance_status('job-a', opts)
        assert.equal(status_after.locked, false)

        var lock3= await runtime_single_instance('job-a', opts)
        assert.equal(lock3.acquired, true)
        await lock3.release()
    }
    finally {
        await fs.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('runtime: stale and corrupt lock recovery', async () => {
    var tmp_dir= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-stale-'))
    try {
        var lock_path= runtime_lock_path('stale-job', { lock_dir: tmp_dir })
        await fs.writeFile(
            lock_path,
            JSON.stringify({
                pid: 99999999,
                token: 'dead-token',
                startedMs: Date.now() - 10000
            }),
            'utf8'
        )

        var no_reclaim= await runtime_single_instance('stale-job', {
            lock_dir: tmp_dir,
            reclaim_stale: false
        })
        assert.equal(no_reclaim.acquired, false)
        assert.equal(no_reclaim.reason, 'stale_lock')

        var reclaimed= await runtime_single_instance('stale-job', { lock_dir: tmp_dir })
        assert.equal(reclaimed.acquired, true)
        assert.equal(reclaimed.owner.pid, process.pid)
        await reclaimed.release()

        // Corrupt lockfile recovery
        await fs.writeFile(lock_path, '{not valid json', 'utf8')
        var corrupt_reclaimed= await runtime_single_instance('stale-job', { lock_dir: tmp_dir })
        assert.equal(corrupt_reclaimed.acquired, true)
        await corrupt_reclaimed.release()
    }
    finally {
        await fs.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('runtime: runtime_run_single executes once and releases on error', async () => {
    var tmp_dir= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-run-single-'))
    try {
        var res= await runtime_run_single(
            'runner-job',
            async (lock) => {
                assert.equal(lock.acquired, true)
                return 123
            },
            { lock_dir: tmp_dir }
        )
        assert.equal(res.acquired, true)
        assert.equal(res.ran, true)
        assert.equal(res.value, 123)

        var status_after= await runtime_single_instance_status('runner-job', { lock_dir: tmp_dir })
        assert.equal(status_after.locked, false)

        await assert.rejects(
            () => runtime_run_single(
                'runner-job',
                async () => { throw new Error('task failed') },
                { lock_dir: tmp_dir }
            ),
            /task failed/
        )
        var status_after_err= await runtime_single_instance_status('runner-job', { lock_dir: tmp_dir })
        assert.equal(status_after_err.locked, false)

        // When already locked, fn does not run and on_locked is called
        var held= await runtime_single_instance('runner-job', { lock_dir: tmp_dir })
        var locked_called= false
        var skipped= await runtime_run_single(
            'runner-job',
            async () => 'should-not-run',
            {
                lock_dir: tmp_dir,
                on_locked: () => { locked_called= true }
            }
        )
        assert.equal(skipped.acquired, false)
        assert.equal(skipped.ran, false)
        assert.equal(locked_called, true)
        await held.release()
    }
    finally {
        await fs.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('runtime: real child-process exclusion and auto-release on exit', async () => {
    var tmp_dir= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-proc-'))
    var mod_url= pathToFileURL(path.resolve('src-mjs.dev/lib/runtime/libmjs_single_instance.mjs')).href
    var lock_dir_lit= JSON.stringify(tmp_dir)

    try {
        var holder_code= `
import { runtime_single_instance } from ${JSON.stringify(mod_url)}
const lock = await runtime_single_instance('cross-proc-job', { lock_dir: ${lock_dir_lit} })
if (!lock.acquired) process.exit(2)
process.stdout.write('LOCKED\\n')
process.stdin.resume()
process.stdin.on('end', () => process.exit(0))
`
        var holder= spawn(process.execPath, ['--input-type=module', '-e', holder_code], {
            cwd: process.cwd(),
            stdio: ['pipe', 'pipe', 'pipe']
        })

        await new Promise((resolve, reject) => {
            holder.on('error', reject)
            holder.stdout.on('data', (chunk) => {
                if (chunk.toString().includes('LOCKED')) resolve()
            })
        })

        var contender_code= `
import { runtime_single_instance } from ${JSON.stringify(mod_url)}
const lock = await runtime_single_instance('cross-proc-job', { lock_dir: ${lock_dir_lit} })
process.stdout.write(JSON.stringify({ acquired: lock.acquired, reason: lock.reason, ownerPid: lock.owner?.pid }))
`
        var contender_res= await run_node_eval(contender_code)
        assert.equal(contender_res.code, 0)
        var parsed= JSON.parse(contender_res.stdout)
        assert.equal(parsed.acquired, false)
        assert.equal(parsed.reason, 'already_running')
        assert.equal(parsed.ownerPid, holder.pid)

        // End holder cleanly; exit handler should release lockfile
        holder.stdin.end()
        await new Promise((resolve) => holder.on('close', resolve))

        var after_res= await run_node_eval(contender_code)
        assert.equal(after_res.code, 0)
        var after_parsed= JSON.parse(after_res.stdout)
        assert.equal(after_parsed.acquired, true)
        assert.equal(after_parsed.reason, 'acquired')
    }
    finally {
        await fs.rm(tmp_dir, { recursive: true, force: true })
    }
})
