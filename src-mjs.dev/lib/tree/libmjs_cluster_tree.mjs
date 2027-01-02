// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'
import { space_scalar } from './libmjs_cluster_space.mjs'

// 3p
// (none)

class MinHeap {
    #items= []

    get length() {
        return this.#items.length
    }

    push(item) {
        var arr= this.#items
        arr.push(item)
        var i= arr.length - 1
        while (i > 0) {
            var p= (i - 1) >> 1
            if (arr[p].dist <= arr[i].dist) break
            var tmp= arr[p]
            arr[p]= arr[i]
            arr[i]= tmp
            i= p
        }
    }

    pop() {
        var arr= this.#items
        var top= arr[0]
        var last= arr.pop()
        if (arr.length > 0) {
            arr[0]= last
            var i= 0
            var n= arr.length
            while (true) {
                var l= (i << 1) + 1
                var r= l + 1
                var best= i
                if (l < n && arr[l].dist < arr[best].dist) best= l
                if (r < n && arr[r].dist < arr[best].dist) best= r
                if (best === i) break
                var tmp= arr[i]
                arr[i]= arr[best]
                arr[best]= tmp
                i= best
            }
        }
        return top
    }
}

function make_leaf(space, entries) {
    if (space.ordered && entries.length > 1) {
        entries.sort((a, b) => space.compare(a.key, b.key))
    }
    return {
        isLeaf: true,
        entries,
        children: null,
        count: entries.length,
        summary: space.summarizeEntries(entries)
    }
}

function make_internal(space, children) {
    if (space.ordered && children.length > 1) {
        children.sort((a, b) => space.compare(a.summary.min, b.summary.min))
    }
    var count= 0
    for (var i= 0; i < children.length; i++) {
        count+= children[i].count
    }
    return {
        isLeaf: false,
        entries: null,
        children,
        count,
        summary: space.summarizeChildren(children)
    }
}

function refresh_node(space, node) {
    if (node.isLeaf) {
        node.count= node.entries.length
        node.summary= space.summarizeEntries(node.entries)
        return
    }
    var count= 0
    for (var i= 0; i < node.children.length; i++) {
        count+= node.children[i].count
    }
    node.count= count
    node.summary= space.summarizeChildren(node.children)
}

function pick_best_child_index(space, children, key) {
    if (space.ordered) {
        for (var i= 0; i < children.length - 1; i++) {
            if (space.compare(key, children[i].summary.max) <= 0) {
                return i
            }
        }
        return children.length - 1
    }

    var best_idx= 0
    var best_exp= Infinity
    var best_dist= Infinity
    var best_count= Infinity

    for (var i= 0; i < children.length; i++) {
        var child= children[i]
        var exp= space.expansion(child.summary, key)
        var dist= space.minDistance(child.summary, key)
        if (
            exp < best_exp ||
            (exp === best_exp && (dist < best_dist || (dist === best_dist && child.count < best_count)))
        ) {
            best_idx= i
            best_exp= exp
            best_dist= dist
            best_count= child.count
        }
    }
    return best_idx
}

function insert_sorted_entry(space, entries, entry) {
    var lo= 0
    var hi= entries.length
    while (lo < hi) {
        var mid= (lo + hi) >> 1
        if (space.compare(entries[mid].key, entry.key) <= 0) {
            lo= mid + 1
        } else {
            hi= mid
        }
    }
    entries.splice(lo, 0, entry)
}

function insert_into(ctx, node, entry) {
    var space= ctx.space
    var cap= ctx.maxCapacity

    if (node.isLeaf) {
        if (space.ordered) {
            insert_sorted_entry(space, node.entries, entry)
        } else {
            node.entries.push(entry)
        }
        if (node.entries.length <= cap) {
            refresh_node(space, node)
            return null
        }
        var [left_entries, right_entries]= space.splitEntries(node.entries)
        node.entries= left_entries
        refresh_node(space, node)
        return make_leaf(space, right_entries)
    }

    var idx= pick_best_child_index(space, node.children, entry.key)
    var split_child= insert_into(ctx, node.children[idx], entry)
    if (split_child !== null) {
        node.children.splice(idx + 1, 0, split_child)
    }

    if (node.children.length <= cap) {
        if (space.ordered && split_child !== null) {
            node.children.sort((a, b) => space.compare(a.summary.min, b.summary.min))
        }
        refresh_node(space, node)
        return null
    }

    var [left_children, right_children]= space.splitChildren(node.children)
    node.children= left_children
    refresh_node(space, node)
    return make_internal(space, right_children)
}

function delete_from(ctx, node, key, predicate) {
    var space= ctx.space
    var removed= 0

    if (node.isLeaf) {
        var next= []
        for (var i= 0; i < node.entries.length; i++) {
            var e= node.entries[i]
            if (space.equals(e.key, key) && (!predicate || predicate(e))) {
                removed++
            } else {
                next.push(e)
            }
        }
        if (removed > 0) {
            node.entries= next
            if (next.length > 0) {
                refresh_node(space, node)
            } else {
                node.count= 0
                node.summary= null
            }
        }
        return removed
    }

    var kept= []
    for (var i= 0; i < node.children.length; i++) {
        var child= node.children[i]
        if (space.minDistance(child.summary, key) <= 1e-12) {
            removed+= delete_from(ctx, child, key, predicate)
        }
        if (child.count > 0) {
            kept.push(child)
        }
    }

    if (removed > 0) {
        node.children= kept
        if (kept.length > 0) {
            refresh_node(space, node)
        } else {
            node.count= 0
            node.summary= null
        }
    }
    return removed
}

/**
 * Creates a ClusterTree context with a pluggable Space adapter.
 */
export function ctree_create(opts= {}) {
    var space= opts.space ?? space_scalar()
    var maxCapacity= opts.maxCapacity ?? 16

    invariant(space && typeof space.minDistance === 'function', 'ctree_create requires a valid space adapter')
    invariant(Number.isInteger(maxCapacity) && maxCapacity >= 4, 'ctree_create maxCapacity must be an integer >= 4')

    return {
        space,
        maxCapacity,
        root: null
    }
}

/**
 * Inserts a (key, value) entry into the ClusterTree.
 */
export function ctree_insert(ctx, key, value= undefined) {
    var entry= { key, value }
    if (ctx.root === null) {
        ctx.root= make_leaf(ctx.space, [entry])
        return ctx
    }

    var split= insert_into(ctx, ctx.root, entry)
    if (split !== null) {
        ctx.root= make_internal(ctx.space, [ctx.root, split])
    }
    return ctx
}

/**
 * Deletes entries matching key (and optional predicate). Returns count removed.
 */
export function ctree_delete(ctx, key, predicate= null) {
    if (ctx.root === null) return 0
    var removed= delete_from(ctx, ctx.root, key, predicate)
    if (removed === 0) return 0

    if (ctx.root.count === 0) {
        ctx.root= null
    } else {
        while (!ctx.root.isLeaf && ctx.root.children.length === 1) {
            ctx.root= ctx.root.children[0]
        }
    }
    return removed
}

/**
 * Best-first k-nearest-neighbor search. Returns [{ key, value, distance }] sorted ascending.
 */
export function ctree_nearest(ctx, query, k= 1, filter= null) {
    if (ctx.root === null || k <= 0) return []
    var space= ctx.space
    var heap= new MinHeap()
    var results= []

    heap.push({
        dist: space.minDistance(ctx.root.summary, query),
        node: ctx.root,
        entry: null
    })

    while (heap.length > 0 && results.length < k) {
        var top= heap.pop()
        if (top.entry !== null) {
            results.push({
                key: top.entry.key,
                value: top.entry.value,
                distance: top.dist
            })
            continue
        }

        var node= top.node
        if (node.isLeaf) {
            for (var i= 0; i < node.entries.length; i++) {
                var e= node.entries[i]
                if (filter && !filter(e)) continue
                heap.push({
                    dist: space.distance(query, e.key),
                    node: null,
                    entry: e
                })
            }
        } else {
            for (var i= 0; i < node.children.length; i++) {
                var c= node.children[i]
                heap.push({
                    dist: space.minDistance(c.summary, query),
                    node: c,
                    entry: null
                })
            }
        }
    }

    return results
}

/**
 * Range / region query using space.intersects and space.contains.
 */
export function ctree_range(ctx, region, filter= null) {
    if (ctx.root === null) return []
    var space= ctx.space
    var out= []
    var stack= [ctx.root]

    while (stack.length > 0) {
        var node= stack.pop()
        if (!space.intersects(node.summary, region)) continue

        if (node.isLeaf) {
            for (var i= 0; i < node.entries.length; i++) {
                var e= node.entries[i]
                if (space.contains(region, e.key) && (!filter || filter(e))) {
                    out.push({ key: e.key, value: e.value })
                }
            }
        } else {
            for (var i= node.children.length - 1; i >= 0; i--) {
                stack.push(node.children[i])
            }
        }
    }

    return out
}

/**
 * Radius query around center. Returns [{ key, value, distance }] sorted by distance.
 */
export function ctree_radius(ctx, center, radius, filter= null) {
    if (ctx.root === null || radius < 0) return []
    var space= ctx.space
    var out= []
    var stack= [ctx.root]

    while (stack.length > 0) {
        var node= stack.pop()
        if (space.minDistance(node.summary, center) > radius) continue

        if (node.isLeaf) {
            for (var i= 0; i < node.entries.length; i++) {
                var e= node.entries[i]
                if (filter && !filter(e)) continue
                var d= space.distance(center, e.key)
                if (d <= radius) {
                    out.push({ key: e.key, value: e.value, distance: d })
                }
            }
        } else {
            for (var i= node.children.length - 1; i >= 0; i--) {
                stack.push(node.children[i])
            }
        }
    }

    out.sort((a, b) => a.distance - b.distance)
    return out
}

/**
 * Extracts hierarchical clusters by walking top-down until stopWhen(node, depth) returns true.
 */
export function ctree_clusters(ctx, stopWhen= null) {
    if (ctx.root === null) return []
    var stop= stopWhen ?? ((node, depth) => depth >= 2 || node.count <= ctx.maxCapacity)
    var out= []
    var stack= [{ node: ctx.root, depth: 0 }]

    while (stack.length > 0) {
        var { node, depth }= stack.pop()
        if (node.isLeaf || stop(node, depth)) {
            out.push({
                summary: node.summary,
                count: node.count,
                depth,
                isLeaf: node.isLeaf,
                entries: node.isLeaf ? node.entries.slice() : null
            })
        } else {
            for (var i= node.children.length - 1; i >= 0; i--) {
                stack.push({ node: node.children[i], depth: depth + 1 })
            }
        }
    }

    return out
}

/**
 * Returns the 0-based rank-th entry in O(log n) using subtree counts (exact for ordered 1D spaces).
 */
export function ctree_at(ctx, rank) {
    if (ctx.root === null || rank < 0 || rank >= ctx.root.count) return null
    var node= ctx.root
    var rem= rank

    while (!node.isLeaf) {
        for (var i= 0; i < node.children.length; i++) {
            var child= node.children[i]
            if (rem < child.count) {
                node= child
                break
            }
            rem-= child.count
        }
    }

    var e= node.entries[rem]
    return { key: e.key, value: e.value }
}

/**
 * Removes all entries from the ClusterTree.
 */
export function ctree_clear(ctx) {
    ctx.root= null
    return ctx
}
