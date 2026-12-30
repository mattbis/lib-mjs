// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// 2p
import { ansi_boxen, ansi_style } from '../src-mjs.dev/lib/ansi/libmjs_ansi.mjs'
import { arg_get_opt } from '../src-mjs.dev/lib/arg/libmjs_arg.mjs'
import { libmjs_CircularBuffer } from '../src-mjs.dev/lib/buffer/libmjs_CircularBuffer.mjs'
import { env_host_type, env_is_node } from '../src-mjs.dev/lib/host/libmjs_env.mjs'
import {
    libmjs_ChalkPack,
    log_br,
    log_create,
    log_create_logger,
    log_host_type,
    log_write
} from '../src-mjs.dev/lib/logger/index.mjs'

// 3p
// (none)

function create_mock_console() {
    var calls= []
    var record= (method) => (...args) => calls.push({ method, args })
    return {
        calls,
        log: record('log'),
        info: record('info'),
        warn: record('warn'),
        error: record('error')
    }
}

test('it should log at each level and alias via OOP wrapper', () => {
    var mock_console= create_mock_console()
    var l= log_create_logger({ console: mock_console, color: false, prefix: '[app] ' })

    l.e('err')
    l.fatal('fat')
    l.h('title')
    l.i('inf')
    l.w('wrn')
    l.n('nope')
    l.y('yep')
    l.br()
    l.kv({ k: 'mode', v: 'test' })

    var methods= mock_console.calls.map((c) => c.method)
    assert.deepEqual(methods, [
        'error', // e
        'error', // fatal
        'log',   // head pre_br
        'log',   // head
        'log',   // head post_br
        'info',  // i
        'warn',  // w
        'log',   // n
        'log',   // y
        'log',   // br
        'info'   // kv
    ])

    assert.equal(mock_console.calls[0].args[0], '[app] err')
    assert.equal(mock_console.calls[3].args[0], '[app] title')
    assert.equal(l.buffer.items.length, 8)
    assert.equal(l.host_type(), 'node')
    assert.equal(l.host_type('browser'), 'browser')
    assert.equal(l.host_type(), 'browser')
})

test('it should support stateless functional primitives (Dual Surface API)', () => {
    var mock_console= create_mock_console()
    var ctx= log_create({ console: mock_console, color: false })

    log_write(ctx, 'info', ['hello'])
    log_br(ctx)
    assert.equal(log_host_type(ctx), 'node')
    assert.equal(mock_console.calls.length, 2)
    assert.equal(ctx.buffer.items.length, 1)
})

test('it should maintain a circular rolling buffer', () => {
    var l= new libmjs_ChalkPack({ target: 'array', limit: 3 })

    l.i('one')
    l.i('two')
    l.i('three')
    l.i('four')
    l.i('five')

    assert.equal(l.buffer.items.length, 3)
    assert.deepEqual(
        l.buffer.items.map((e) => e.text),
        ['three', 'four', 'five']
    )
})

test('it should write the last message to disk', async () => {
    var tmp_dir= await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lib-mjs-'))
    var log_file= path.join(tmp_dir, 'nested', 'last.log')

    try {
        var l= log_create_logger({ target: 'array' })
        l.i('first')
        l.w('second-last')

        var result= await l.write_last(log_file)
        assert.equal(result.written, true)

        var content= await fs.promises.readFile(log_file, 'utf8')
        assert.match(content, /\[WARN\] second-last/)
        assert.equal(content.trim().split('\n').length, 1)
    }
    finally {
        await fs.promises.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('it should chunk write batches of messages to disk', async () => {
    var tmp_dir= await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lib-mjs-batch-'))
    var log_file= path.join(tmp_dir, 'batch.log')

    try {
        var l= log_create_logger({ target: 'array', limit: 10 })
        for (var i= 1; i <= 7; i++) {
            l.i(`msg-${i}`)
        }

        var result= await l.write_batch(log_file, { chunk_size: 3, drain: true })
        assert.equal(result.chunks, 3)
        assert.equal(result.count, 7)
        assert.equal(l.buffer.items.length, 0)

        var lines= (await fs.promises.readFile(log_file, 'utf8')).trim().split('\n')
        assert.equal(lines.length, 7)
        assert.match(lines[0], /msg-1/)
        assert.match(lines[6], /msg-7/)
    }
    finally {
        await fs.promises.rm(tmp_dir, { recursive: true, force: true })
    }
})

test('common helpers: ansi, arg, env, and circular buffer', () => {
    assert.equal(env_is_node(), true)
    assert.equal(env_host_type(), 'node')
    assert.equal(env_host_type('browser'), 'browser')

    assert.equal(arg_get_opt({ foo: 0 }, 'foo', 42), 0)
    assert.equal(arg_get_opt({}, 'foo', 42), 42)

    var styled= ansi_style('ok', { fg: 'green', color: true })
    assert.match(styled, /\x1b\[32mok\x1b\[0m/)
    assert.equal(ansi_style('ok', { fg: 'green', color: false }), 'ok')

    var boxed= ansi_boxen('hello', { title: 'WARN' })
    assert.match(boxed, /WARN/)
    assert.match(boxed, /│ hello\s+│/)

    var buf= new libmjs_CircularBuffer(2)
    buf.push('a')
    buf.push('b')
    buf.push('c')
    assert.deepEqual(buf.to_array(), ['b', 'c'])
})
