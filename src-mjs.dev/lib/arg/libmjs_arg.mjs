// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
// (none)

// 3p
// (none)

/**
 * Prototype-pollution-safe option extractor using Object.hasOwn.
 */
export function arg_get_opt(options, key, fallback= undefined) {
    if (options && typeof options === 'object' && Object.hasOwn(options, key)) {
        var val= options[key]
        return val !== undefined ? val : fallback
    }
    return fallback
}
