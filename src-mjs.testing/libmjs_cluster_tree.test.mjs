// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import assert from 'node:assert/strict'
import test from 'node:test'

// 2p
import {
    ctree_at,
    ctree_clear,
    ctree_clusters,
    ctree_create,
    ctree_delete,
    ctree_insert,
    ctree_nearest,
    ctree_radius,
    ctree_range,
    libmjs_ClusterTree,
    space_box,
    space_scalar,
    space_string,
    space_vector
} from '../src-mjs.dev/lib/tree/libmjs_ClusterTree.mjs'

// 3p
// (none)

test('ClusterTree scalar: range, nearest, rank (at), delete, clear', () => {
    var tree= new libmjs_ClusterTree({ space: space_scalar(), maxCapacity: 4 })
    var nums= [50, 10, 90, 30, 70, 20, 40, 60, 80, 100, 5, 15, 25]
    for (var n of nums) {
        tree.insert(n, `v${n}`)
    }

    assert.equal(tree.size, nums.length)
    assert.deepEqual(tree.summary, { min: 5, max: 100 })

    // Range query
    var inRange= tree.range({ min: 20, max: 50 }).map(x => x.key).sort((a, b) => a - b)
    assert.deepEqual(inRange, [20, 25, 30, 40, 50])

    // Nearest (closest 3 to 42)
    var near= tree.nearest(42, 3).map(x => x.key)
    assert.deepEqual(near, [40, 50, 30])

    // Rank (0-based sorted order)
    var sorted= nums.slice().sort((a, b) => a - b)
    for (var i= 0; i < sorted.length; i++) {
        assert.equal(tree.at(i).key, sorted[i])
    }
    assert.equal(tree.at(-1), null)
    assert.equal(tree.at(sorted.length), null)

    // Delete & re-verify rank (25 is at index 4, 40 moves from index 6 to index 5)
    assert.equal(tree.delete(30), 1)
    assert.equal(tree.delete(999), 0)
    assert.equal(tree.size, nums.length - 1)
    assert.equal(tree.at(4).key, 25)
    assert.equal(tree.at(5).key, 40)

    // Clear
    tree.clear()
    assert.equal(tree.size, 0)
    assert.equal(tree.summary, null)
    assert.deepEqual(tree.nearest(10, 3), [])
})

test('ClusterTree string: prefix range, nearest, and rank', () => {
    var tree= new libmjs_ClusterTree({ space: space_string(), maxCapacity: 4 })
    var words= ['apple', 'apricot', 'application', 'banana', 'band', 'cat', 'car', 'cart', 'dog']
    for (var w of words) {
        tree.insert(w, w.length)
    }

    var prefix= tree.range({ min: 'app', max: 'app\uffff' }).map(x => x.key).sort()
    assert.deepEqual(prefix, ['apple', 'application'])

    var near= tree.nearest('apply', 2).map(x => x.key)
    assert.ok(near.includes('apple') && near.includes('application'))

    assert.equal(tree.at(0).key, 'apple')
    assert.equal(tree.at(words.length - 1).key, 'dog')
})

test('ClusterTree box(2): 2D range, radius, nearest vs brute-force, and clusters', () => {
    var tree= new libmjs_ClusterTree({ space: space_box(2), maxCapacity: 6 })
    var points= []
    for (var x= 0; x < 10; x++) {
        for (var y= 0; y < 10; y++) {
            var p= [x * 10, y * 10]
            points.push(p)
            tree.insert(p, `${x},${y}`)
        }
    }

    assert.equal(tree.size, 100)

    // Viewport range
    var boxHits= tree.range({ min: [15, 25], max: [35, 45] })
    assert.equal(boxHits.length, 4) // (20,30), (20,40), (30,30), (30,40)

    // Nearest 5 to [23, 27] vs brute-force Euclidean
    var q= [23, 27]
    var got= tree.nearest(q, 5).map(r => r.distance)
    var expected= points
        .map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))
        .sort((a, b) => a - b)
        .slice(0, 5)
    assert.equal(got.length, expected.length)
    for (var i= 0; i < got.length; i++) {
        assert.ok(Math.abs(got[i] - expected[i]) < 1e-12)
    }

    // Radius query
    var radHits= tree.radius([0, 0], 15).map(r => r.value)
    assert.deepEqual(radHits, ['0,0', '0,1', '1,0', '1,1'])

    // Clusters at depth 1 should partition all 100 points
    var clusters= tree.clusters((_node, depth) => depth >= 1)
    assert.ok(clusters.length >= 2)
    var total= clusters.reduce((acc, c) => acc + c.count, 0)
    assert.equal(total, 100)
})

test('ClusterTree vector: Euclidean & Cosine k-NN, BIRCH summary, filter, and delete', () => {
    var euc= new libmjs_ClusterTree({ space: space_vector({ metric: 'euclidean' }), maxCapacity: 4 })
    var vecs= [
        { k: [1, 0, 0, 0], v: 'a1' },
        { k: [1.1, 0.1, 0, 0], v: 'a2' },
        { k: [0.9, -0.1, 0, 0], v: 'a3' },
        { k: [0, 1, 0, 0], v: 'b1' },
        { k: [0.1, 1.1, 0, 0], v: 'b2' },
        { k: [0, 0, 1, 0], v: 'c1' },
        { k: [0, 0, 1.2, 0.1], v: 'c2' },
        { k: [0, 0, 0, 1], v: 'd1' }
    ]
    for (var item of vecs) euc.insert(item.k, item.v)

    assert.equal(euc.summary.count, 8)
    assert.ok(euc.summary.radius > 0)

    var near= euc.nearest([1.05, 0.05, 0, 0], 3).map(r => r.value)
    assert.deepEqual(near.sort(), ['a1', 'a2', 'a3'])

    // Filtered k-NN
    var filtered= euc.nearest([1.05, 0.05, 0, 0], 2, e => e.value !== 'a2').map(r => r.value)
    assert.ok(!filtered.includes('a2'))
    assert.equal(filtered.length, 2)

    // Delete by key
    assert.equal(euc.delete([1.1, 0.1, 0, 0]), 1)
    assert.equal(euc.size, 7)

    // Cosine metric (magnitude-invariant)
    var cos= new libmjs_ClusterTree({ space: space_vector({ metric: 'cosine' }), maxCapacity: 4 })
    cos.insert([10, 0, 0], 'x-big')
    cos.insert([0.1, 0.01, 0], 'x-near')
    cos.insert([0, 5, 0], 'y')
    cos.insert([0, 0, 5], 'z')

    var cosNear= cos.nearest([2, 0, 0], 2).map(r => r.value)
    assert.deepEqual(cosNear, ['x-big', 'x-near'])
})

test('ClusterTree functional primitives (Dual Surface API)', () => {
    var ctx= ctree_create({ space: space_scalar(), maxCapacity: 4 })
    for (var i= 1; i <= 10; i++) {
        ctree_insert(ctx, i * 10, i)
    }

    assert.equal(ctree_at(ctx, 0).key, 10)
    assert.equal(ctree_range(ctx, { min: 30, max: 60 }).length, 4)
    assert.equal(ctree_nearest(ctx, 48, 1)[0].key, 50)
    assert.equal(ctree_radius(ctx, 50, 10).length, 3)
    assert.ok(ctree_clusters(ctx).length >= 1)
    assert.equal(ctree_delete(ctx, 50), 1)

    ctree_clear(ctx)
    assert.equal(ctx.root, null)
})
