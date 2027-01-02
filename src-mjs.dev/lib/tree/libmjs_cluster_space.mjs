// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'

// 3p
// (none)

function lcp_length(a, b) {
    var len= Math.min(a.length, b.length)
    var i= 0
    while (i < len && a.charCodeAt(i) === b.charCodeAt(i)) {
        i++
    }
    return i
}

function median_split_entries(entries, compare) {
    var sorted= entries.slice().sort((a, b) => compare(a.key, b.key))
    var mid= sorted.length >> 1
    return [sorted.slice(0, mid), sorted.slice(mid)]
}

function vec_norm(v) {
    var sum= 0
    for (var i= 0; i < v.length; i++) {
        sum+= v[i] * v[i]
    }
    return Math.sqrt(sum)
}

function vec_euclidean(a, b) {
    var sum= 0
    for (var i= 0; i < a.length; i++) {
        var d= a[i] - b[i]
        sum+= d * d
    }
    return Math.sqrt(sum)
}

function vec_cosine_metric(a, b) {
    // Chord distance on unit sphere: sqrt(2 * (1 - cos(a, b))).
    // Monotonic with cosine similarity and satisfies triangle inequality.
    var dot= 0
    var na= 0
    var nb= 0
    for (var i= 0; i < a.length; i++) {
        dot+= a[i] * b[i]
        na+= a[i] * a[i]
        nb+= b[i] * b[i]
    }
    if (na === 0 || nb === 0) {
        return na === nb ? 0 : Math.SQRT2
    }
    var cos= dot / (Math.sqrt(na) * Math.sqrt(nb))
    if (cos > 1) cos= 1
    if (cos < -1) cos= -1
    return Math.sqrt(2 * (1 - cos))
}

function make_1d_space(opts) {
    var compare= opts.compare
    var dist= opts.distance
    var min_dist= opts.minDistance
    var equals= opts.equals || ((a, b) => compare(a, b) === 0)

    return {
        ordered: true,
        compare,
        equals,
        distance: dist,

        summarizeEntries(entries) {
            var min= entries[0].key
            var max= entries[0].key
            for (var i= 1; i < entries.length; i++) {
                var k= entries[i].key
                if (compare(k, min) < 0) min= k
                if (compare(k, max) > 0) max= k
            }
            return { min, max }
        },

        summarizeChildren(children) {
            var min= children[0].summary.min
            var max= children[0].summary.max
            for (var i= 1; i < children.length; i++) {
                var s= children[i].summary
                if (compare(s.min, min) < 0) min= s.min
                if (compare(s.max, max) > 0) max= s.max
            }
            return { min, max }
        },

        expansion(summary, key) {
            if (compare(key, summary.min) < 0) return dist(key, summary.min)
            if (compare(key, summary.max) > 0) return dist(key, summary.max)
            return 0
        },

        minDistance: min_dist,

        intersects(summary, region) {
            return compare(summary.max, region.min) >= 0 && compare(summary.min, region.max) <= 0
        },

        contains(region, key) {
            return compare(key, region.min) >= 0 && compare(key, region.max) <= 0
        },

        splitEntries(entries) {
            return median_split_entries(entries, compare)
        },

        splitChildren(children) {
            var sorted= children.slice().sort((a, b) => compare(a.summary.min, b.summary.min))
            var mid= sorted.length >> 1
            return [sorted.slice(0, mid), sorted.slice(mid)]
        }
    }
}

/**
 * 1D numeric space (supports exact range, nearest, and rank queries).
 */
export function space_scalar() {
    return make_1d_space({
        compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
        equals: (a, b) => a === b,
        distance: (a, b) => Math.abs(a - b),
        minDistance(summary, q) {
            if (q < summary.min) return summary.min - q
            if (q > summary.max) return q - summary.max
            return 0
        }
    })
}

/**
 * 1D lexicographical string space (supports prefix ranges, nearest, and rank).
 */
export function space_string() {
    var compare= (a, b) => (a < b ? -1 : a > b ? 1 : 0)
    var distance= (a, b) => (a === b ? 0 : 1 / (1 + lcp_length(a, b)))

    return make_1d_space({
        compare,
        equals: (a, b) => a === b,
        distance,
        minDistance(summary, q) {
            if (q < summary.min) return distance(q, summary.min)
            if (q > summary.max) return distance(q, summary.max)
            return 0
        }
    })
}

/**
 * N-dimensional axis-aligned bounding box space (e.g. 2D geo or spatial coords).
 */
export function space_box(dims= 2) {
    invariant(Number.isInteger(dims) && dims >= 1, 'space_box dims must be a positive integer')

    function box_measure(min, max) {
        var vol= 1
        var perim= 0
        for (var i= 0; i < dims; i++) {
            var span= max[i] - min[i]
            vol*= span
            perim+= span
        }
        return vol > 0 ? vol : perim
    }

    function distance(a, b) {
        var sum= 0
        for (var i= 0; i < dims; i++) {
            var d= a[i] - b[i]
            sum+= d * d
        }
        return Math.sqrt(sum)
    }

    function equals(a, b) {
        for (var i= 0; i < dims; i++) {
            if (a[i] !== b[i]) return false
        }
        return true
    }

    function summarize_boxes(items, get_min, get_max) {
        var min= get_min(items[0]).slice()
        var max= get_max(items[0]).slice()
        for (var i= 1; i < items.length; i++) {
            var bmin= get_min(items[i])
            var bmax= get_max(items[i])
            for (var d= 0; d < dims; d++) {
                if (bmin[d] < min[d]) min[d]= bmin[d]
                if (bmax[d] > max[d]) max[d]= bmax[d]
            }
        }
        return { min, max }
    }

    function split_by_widest_axis(items, get_coord) {
        var min= get_coord(items[0]).slice()
        var max= get_coord(items[0]).slice()
        for (var i= 1; i < items.length; i++) {
            var c= get_coord(items[i])
            for (var d= 0; d < dims; d++) {
                if (c[d] < min[d]) min[d]= c[d]
                if (c[d] > max[d]) max[d]= c[d]
            }
        }
        var axis= 0
        var best_span= -1
        for (var d= 0; d < dims; d++) {
            var span= max[d] - min[d]
            if (span > best_span) {
                best_span= span
                axis= d
            }
        }
        var sorted= items.slice().sort((a, b) => get_coord(a)[axis] - get_coord(b)[axis])
        var mid= sorted.length >> 1
        return [sorted.slice(0, mid), sorted.slice(mid)]
    }

    return {
        ordered: false,
        equals,
        distance,

        summarizeEntries(entries) {
            return summarize_boxes(entries, e => e.key, e => e.key)
        },

        summarizeChildren(children) {
            return summarize_boxes(children, c => c.summary.min, c => c.summary.max)
        },

        expansion(summary, key) {
            var before= box_measure(summary.min, summary.max)
            var nmin= summary.min.slice()
            var nmax= summary.max.slice()
            for (var d= 0; d < dims; d++) {
                if (key[d] < nmin[d]) nmin[d]= key[d]
                if (key[d] > nmax[d]) nmax[d]= key[d]
            }
            return box_measure(nmin, nmax) - before
        },

        minDistance(summary, q) {
            var sum= 0
            for (var d= 0; d < dims; d++) {
                var v= 0
                if (q[d] < summary.min[d]) v= summary.min[d] - q[d]
                else if (q[d] > summary.max[d]) v= q[d] - summary.max[d]
                sum+= v * v
            }
            return Math.sqrt(sum)
        },

        intersects(summary, region) {
            for (var d= 0; d < dims; d++) {
                if (summary.max[d] < region.min[d] || summary.min[d] > region.max[d]) {
                    return false
                }
            }
            return true
        },

        contains(region, key) {
            for (var d= 0; d < dims; d++) {
                if (key[d] < region.min[d] || key[d] > region.max[d]) {
                    return false
                }
            }
            return true
        },

        splitEntries(entries) {
            return split_by_widest_axis(entries, e => e.key)
        },

        splitChildren(children) {
            return split_by_widest_axis(children, c => c.summary.min)
        }
    }
}

/**
 * N-dimensional vector space with Ball-Tree + BIRCH CF summary ({ count, sum, centroid, radius }).
 * Supports 'euclidean' (default) and 'cosine' metrics.
 */
export function space_vector(opts= {}) {
    var metric= opts.metric ?? 'euclidean'
    invariant(metric === 'euclidean' || metric === 'cosine', 'space_vector metric must be euclidean or cosine')

    var dist= metric === 'cosine' ? vec_cosine_metric : vec_euclidean

    function normalize_if_cosine(v) {
        if (metric !== 'cosine') return v
        var n= vec_norm(v)
        if (n === 0) return v
        var out= new Array(v.length)
        for (var i= 0; i < v.length; i++) out[i]= v[i] / n
        return out
    }

    function equals(a, b) {
        if (a.length !== b.length) return false
        for (var i= 0; i < a.length; i++) {
            if (a[i] !== b[i]) return false
        }
        return true
    }

    function farthest_pair_split(items, get_vec) {
        var p0= get_vec(items[0])
        var idx1= 0
        var max1= -1
        for (var i= 0; i < items.length; i++) {
            var d= dist(p0, get_vec(items[i]))
            if (d > max1) {
                max1= d
                idx1= i
            }
        }
        var p1= get_vec(items[idx1])
        var idx2= 0
        var max2= -1
        for (var i= 0; i < items.length; i++) {
            var d= dist(p1, get_vec(items[i]))
            if (d > max2) {
                max2= d
                idx2= i
            }
        }
        var p2= get_vec(items[idx2])

        var left= []
        var right= []
        for (var i= 0; i < items.length; i++) {
            var v= get_vec(items[i])
            if (dist(v, p1) <= dist(v, p2)) {
                left.push(items[i])
            } else {
                right.push(items[i])
            }
        }
        // Fallback if all points are identical
        if (left.length === 0 || right.length === 0) {
            var mid= items.length >> 1
            return [items.slice(0, mid), items.slice(mid)]
        }
        return [left, right]
    }

    return {
        ordered: false,
        equals,
        distance: dist,

        summarizeEntries(entries) {
            var dims= entries[0].key.length
            var sum= new Array(dims).fill(0)
            var count= entries.length
            for (var i= 0; i < count; i++) {
                var v= normalize_if_cosine(entries[i].key)
                for (var d= 0; d < dims; d++) sum[d]+= v[d]
            }
            var centroid= new Array(dims)
            for (var d= 0; d < dims; d++) centroid[d]= sum[d] / count
            if (metric === 'cosine') centroid= normalize_if_cosine(centroid)

            var radius= 0
            for (var i= 0; i < count; i++) {
                var r= dist(centroid, entries[i].key)
                if (r > radius) radius= r
            }
            return { count, sum, centroid, radius }
        },

        summarizeChildren(children) {
            var dims= children[0].summary.sum.length
            var sum= new Array(dims).fill(0)
            var count= 0
            for (var i= 0; i < children.length; i++) {
                var cs= children[i].summary
                count+= cs.count
                for (var d= 0; d < dims; d++) sum[d]+= cs.sum[d]
            }
            var centroid= new Array(dims)
            for (var d= 0; d < dims; d++) centroid[d]= sum[d] / count
            if (metric === 'cosine') centroid= normalize_if_cosine(centroid)

            var radius= 0
            for (var i= 0; i < children.length; i++) {
                var cs= children[i].summary
                var r= dist(centroid, cs.centroid) + cs.radius
                if (r > radius) radius= r
            }
            return { count, sum, centroid, radius }
        },

        expansion(summary, key) {
            return dist(summary.centroid, key)
        },

        minDistance(summary, q) {
            var d= dist(summary.centroid, q) - summary.radius
            return d > 0 ? d : 0
        },

        intersects(summary, region) {
            if (region.center !== undefined && region.radius !== undefined) {
                return dist(summary.centroid, region.center) <= summary.radius + region.radius
            }
            return true
        },

        contains(region, key) {
            if (region.center !== undefined && region.radius !== undefined) {
                return dist(region.center, key) <= region.radius
            }
            return true
        },

        splitEntries(entries) {
            return farthest_pair_split(entries, e => e.key)
        },

        splitChildren(children) {
            return farthest_pair_split(children, c => c.summary.centroid)
        }
    }
}
