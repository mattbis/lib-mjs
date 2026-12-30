/**
 * Lightweight ANSI foreground/background styling and box formatting.
 */

const RESET = '\x1b[0m'

export const FG = {
    black: '\x1b[30m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    gray: '\x1b[90m'
}

export const BG = {
    bgBlack: '\x1b[40m',
    bgRed: '\x1b[41m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgBlue: '\x1b[44m',
    bgMagenta: '\x1b[45m',
    bgCyan: '\x1b[46m',
    bgWhite: '\x1b[47m'
}

/**
 * Wrap text with ANSI fg/bg codes when color is enabled.
 */
export function style(text, { fg, bg, color = true } = {}) {
    if (!color || (!fg && !bg)) return text
    const fgCode = fg ? (FG[fg] || '') : ''
    const bgCode = bg ? (BG[bg] || '') : ''
    if (!fgCode && !bgCode) return text
    return `${bgCode}${fgCode}${text}${RESET}`
}

/**
 * Render a simple single-line Unicode box around text (lightweight boxen).
 */
export function boxen(text, { title = '', padding = 1 } = {}) {
    const lines = String(text).split(/\r?\n/)
    const pad = ' '.repeat(Math.max(0, padding))
    const contentWidth = Math.max(
        title ? title.length + 2 : 0,
        ...lines.map((line) => line.length)
    )
    const innerWidth = contentWidth + padding * 2

    let topBorder
    if (title) {
        const label = ` ${title} `
        const remaining = Math.max(0, innerWidth - label.length)
        const left = Math.floor(remaining / 2)
        const right = remaining - left
        topBorder = `┌${'─'.repeat(left)}${label}${'─'.repeat(right)}┐`
    }
    else {
        topBorder = `┌${'─'.repeat(innerWidth)}┐`
    }

    const body = lines.map((line) => {
        const trail = ' '.repeat(contentWidth - line.length)
        return `│${pad}${line}${trail}${pad}│`
    })
    const bottomBorder = `└${'─'.repeat(innerWidth)}┘`

    return [topBorder, ...body, bottomBorder].join('\n')
}
