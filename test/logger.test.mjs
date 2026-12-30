import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { boxen, style } from '../src-mjs.dev/lib/ansi.mjs'
import { CircularBuffer } from '../src-mjs.dev/lib/circular-buffer.mjs'
import { getHostType, isNode } from '../src-mjs.dev/lib/env.mjs'
import ChalkPack, { createLogger } from '../src-mjs.dev/lib/logger/index.mjs'

function createMockConsole() {
    const calls = []
    const record = (method) => (...args) => calls.push({ method, args })
    return {
        calls,
        log: record('log'),
        info: record('info'),
        warn: record('warn'),
        error: record('error')
    }
}

test('it should log at each level and alias', () => {
    const mockConsole = createMockConsole()
    const l = createLogger({ console: mockConsole, color: false, prefix: '[app] ' })

    l.e('err')
    l.fatal('fat')
    l.h('title')
    l.i('inf')
    l.w('wrn')
    l.n('nope')
    l.y('yep')
    l.br()
    l.kv({ k: 'mode', v: 'test' })

    const methods = mockConsole.calls.map((c) => c.method)
    assert.deepEqual(methods, [
        'error', // e
        'error', // fatal
        'log',   // head preBr
        'log',   // head
        'log',   // head postBr
        'info',  // i
        'warn',  // w
        'log',   // n
        'log',   // y
        'log',   // br
        'info'   // kv
    ])

    assert.equal(mockConsole.calls[0].args[0], '[app] err')
    assert.equal(mockConsole.calls[3].args[0], '[app] title')
    assert.equal(l.buffer.length, 8)
})

test('it should maintain a circular rolling buffer', () => {
    const l = new ChalkPack({ target: 'array', limit: 3 })

    l.i('one')
    l.i('two')
    l.i('three')
    l.i('four')
    l.i('five')

    assert.equal(l.buffer.length, 3)
    assert.deepEqual(
        l.buffer.toArray().map((e) => e.text),
        ['three', 'four', 'five']
    )
    assert.equal(l.buffer.last().text, 'five')
})

test('it should write the last message to disk', async () => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lib-mjs-'))
    const logFile = path.join(tmpDir, 'nested', 'last.log')

    try {
        const l = createLogger({ target: 'array' })
        l.i('first')
        l.w('second-last')

        const result = await l.writeLast(logFile)
        assert.equal(result.written, true)

        const content = await fs.promises.readFile(logFile, 'utf8')
        assert.match(content, /\[WARN\] second-last/)
        assert.equal(content.trim().split('\n').length, 1)
    }
    finally {
        await fs.promises.rm(tmpDir, { recursive: true, force: true })
    }
})

test('it should chunk write batches of messages to disk', async () => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lib-mjs-batch-'))
    const logFile = path.join(tmpDir, 'batch.log')

    try {
        const l = createLogger({ target: 'array', limit: 10 })
        for (let i = 1; i <= 7; i++) {
            l.i(`msg-${i}`)
        }

        const result = await l.writeBatch(logFile, { chunkSize: 3, drain: true })
        assert.equal(result.chunks, 3)
        assert.equal(result.count, 7)
        assert.equal(l.buffer.length, 0)

        const lines = (await fs.promises.readFile(logFile, 'utf8')).trim().split('\n')
        assert.equal(lines.length, 7)
        assert.match(lines[0], /msg-1/)
        assert.match(lines[6], /msg-7/)
    }
    finally {
        await fs.promises.rm(tmpDir, { recursive: true, force: true })
    }
})

test('common helpers: ansi, env, and circular buffer', () => {
    assert.equal(isNode(), true)
    assert.equal(getHostType(), 'node')
    assert.equal(getHostType('browser'), 'browser')

    const styled = style('ok', { fg: 'green', color: true })
    assert.match(styled, /\x1b\[32mok\x1b\[0m/)
    assert.equal(style('ok', { fg: 'green', color: false }), 'ok')

    const boxed = boxen('hello', { title: 'WARN' })
    assert.match(boxed, /WARN/)
    assert.match(boxed, /│ hello\s+│/)

    const buf = new CircularBuffer(2)
    buf.push('a')
    buf.push('b')
    buf.push('c')
    assert.deepEqual(buf.toArray(), ['b', 'c'])
})
