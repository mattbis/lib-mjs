// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { arg_get_opt } from '../arg/libmjs_arg.mjs'

// 3p
// (none)

const ANSI_RESET= '\x1b[0m'

export const ANSI_FG= Object.freeze({
    black: '\x1b[30m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    gray: '\x1b[90m'
})

export const ANSI_BG= Object.freeze({
    bgBlack: '\x1b[40m',
    bgRed: '\x1b[41m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgBlue: '\x1b[44m',
    bgMagenta: '\x1b[45m',
    bgCyan: '\x1b[46m',
    bgWhite: '\x1b[47m'
})

export function ansi_style(text, options= {}) {
    var color= arg_get_opt(options, 'color', true)
    var fg= arg_get_opt(options, 'fg', '')
    var bg= arg_get_opt(options, 'bg', '')
    if (!color || (!fg && !bg)) return text

    var fg_code= fg && Object.hasOwn(ANSI_FG, fg) ? ANSI_FG[fg] : ''
    var bg_code= bg && Object.hasOwn(ANSI_BG, bg) ? ANSI_BG[bg] : ''
    if (!fg_code && !bg_code) return text

    return `${bg_code}${fg_code}${text}${ANSI_RESET}`
}

export function ansi_boxen(text, options= {}) {
    var title= arg_get_opt(options, 'title', '')
    var padding= arg_get_opt(options, 'padding', 1)
    var lines= String(text).split(/\r?\n/)
    var pad= ' '.repeat(Math.max(0, padding))
    var content_width= Math.max(
        title ? title.length + 2 : 0,
        ...lines.map((line) => line.length)
    )
    var inner_width= content_width + padding * 2

    var top_border
    if (title) {
        var label= ` ${title} `
        var remaining= Math.max(0, inner_width - label.length)
        var left= Math.floor(remaining / 2)
        var right= remaining - left
        top_border= `┌${'─'.repeat(left)}${label}${'─'.repeat(right)}┐`
    }
    else {
        top_border= `┌${'─'.repeat(inner_width)}┐`
    }

    var body= lines.map((line) => {
        var trail= ' '.repeat(content_width - line.length)
        return `│${pad}${line}${trail}${pad}│`
    })
    var bottom_border= `└${'─'.repeat(inner_width)}┘`

    return [top_border, ...body, bottom_border].join('\n')
}
