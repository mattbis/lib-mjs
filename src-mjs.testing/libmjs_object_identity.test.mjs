// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import assert from 'node:assert/strict'
import test from 'node:test'

// 2p
import { identify, identity_equal, identity_of } from '../src-mjs.dev/lib/identity/libmjs_object_identity.mjs'

// 3p
// (none)

test('identity: primitives and type separation', () => {
    assert.equal(identify(null), identity_of(null))
    assert.notEqual(identify(null), identify(undefined))
    assert.notEqual(identify(1), identify('1'))
    assert.notEqual(identify(true), identify('true'))
    assert.notEqual(identify(1n), identify(1))
    assert.notEqual(identify(-0), identify(0))
    assert.equal(identify(Number.NaN), identify(Number.NaN))
    assert.notEqual(identify(Number.NaN), identify('NaN'))
    assert.equal(identify(Symbol.for('k')), identify(Symbol.for('k')))
    assert.notEqual(identify(Symbol.for('k')), identify(Symbol('k')))
})

test('identity: canonical object key ordering and nested structures', () => {
    var a= { z: [1, { b: 2, a: 1 }], a: 'hello' }
    var b= { a: 'hello', z: [1, { a: 1, b: 2 }] }
    assert.equal(identify(a), identify(b))
    assert.equal(identity_equal(a, b), true)

    var null_proto= Object.assign(Object.create(null), { a: 1, b: 2 })
    assert.equal(identity_equal(null_proto, { b: 2, a: 1 }), true)

    assert.equal(identity_equal({ a: 1, b: undefined }, { a: 1 }), false)
})

test('identity: arrays, sparse arrays, Set, Map, Date, RegExp, TypedArray', () => {
    assert.equal(identity_equal([1, 2, 3], [1, 2, 3]), true)
    assert.equal(identity_equal([1, 2], [2, 1]), false)
    // eslint-disable-next-line no-sparse-arrays
    assert.equal(identity_equal([, 1], [undefined, 1]), false)

    assert.equal(identity_equal(new Set([1, 2, 3]), new Set([3, 1, 2])), true)
    assert.equal(
        identity_equal(
            new Map([['a', { x: 1, y: 2 }], ['b', 2]]),
            new Map([['b', 2], ['a', { y: 2, x: 1 }]])
        ),
        true
    )

    var d1= new Date('2027-01-02T00:00:00.000Z')
    var d2= new Date('2027-01-02T00:00:00.000Z')
    assert.equal(identity_equal(d1, d2), true)
    assert.equal(identity_equal(new Date('invalid'), new Date('invalid')), true)

    assert.equal(identity_equal(/abc/gi, /abc/gi), true)
    assert.equal(identity_equal(/abc/g, /abc/i), false)

    assert.equal(identity_equal(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true)
    assert.equal(identity_equal(new Uint8Array([1, 2, 3]), new Int8Array([1, 2, 3])), false)
})

test('identity: shared references (DAG) and circular references', () => {
    var shared= { x: 1 }
    var dag1= [shared, shared]
    var dag2= [{ x: 1 }, { x: 1 }]
    assert.equal(identity_equal(dag1, dag2), true)

    var c1= { name: 'node' }
    c1.self= c1
    var c2= { name: 'node' }
    c2.self= c2
    assert.equal(identity_equal(c1, c2), true)

    var deep1= { next: null }
    deep1.next= { parent: deep1 }
    var deep2= { next: null }
    deep2.next= { parent: deep2 }
    assert.equal(identity_equal(deep1, deep2), true)
    assert.equal(identity_equal(c1, deep1), false)
})
