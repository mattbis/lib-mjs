// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import {
    space_box,
    space_scalar,
    space_string,
    space_vector
} from './libmjs_cluster_space.mjs'
import {
    ctree_at,
    ctree_clear,
    ctree_clusters,
    ctree_create,
    ctree_delete,
    ctree_insert,
    ctree_nearest,
    ctree_radius,
    ctree_range
} from './libmjs_cluster_tree.mjs'

// 3p
// (none)

export {
    space_box,
    space_scalar,
    space_string,
    space_vector,
    ctree_at,
    ctree_clear,
    ctree_clusters,
    ctree_create,
    ctree_delete,
    ctree_insert,
    ctree_nearest,
    ctree_radius,
    ctree_range
}

/**
 * Thin OOP wrapper delegating to stateless ClusterTree primitives.
 */
export class libmjs_ClusterTree {
    #ctx

    constructor(opts= {}) {
        this.#ctx= ctree_create(opts)
    }

    get size() {
        return this.#ctx.root ? this.#ctx.root.count : 0
    }

    get maxCapacity() {
        return this.#ctx.maxCapacity
    }

    get summary() {
        return this.#ctx.root ? this.#ctx.root.summary : null
    }

    insert(key, value= undefined) {
        ctree_insert(this.#ctx, key, value)
        return this
    }

    delete(key, predicate= null) {
        return ctree_delete(this.#ctx, key, predicate)
    }

    nearest(query, k= 1, filter= null) {
        return ctree_nearest(this.#ctx, query, k, filter)
    }

    range(region, filter= null) {
        return ctree_range(this.#ctx, region, filter)
    }

    radius(center, radius, filter= null) {
        return ctree_radius(this.#ctx, center, radius, filter)
    }

    clusters(stopWhen= null) {
        return ctree_clusters(this.#ctx, stopWhen)
    }

    at(rank) {
        return ctree_at(this.#ctx, rank)
    }

    clear() {
        ctree_clear(this.#ctx)
        return this
    }
}
