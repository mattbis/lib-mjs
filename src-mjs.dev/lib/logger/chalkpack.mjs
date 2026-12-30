import { boxen, FG, style } from '../ansi.mjs'
import { CircularBuffer } from '../circular-buffer.mjs'
import { getHostType, isNode, supportsColor } from '../env.mjs'
import { formatArgs, isFunction, isPlainObject } from '../is.mjs'

const CYCLE_COLORS = Object.keys(FG)

/**
 * Lightweight isomorphic second-party logger with rolling buffer and chunked disk persistence.
 */
export default class ChalkPack {
    static VERSION = '1.0.0'

    static METHODS = {
        error: { k: 'e', a: ['e'], fg: 'red', bg: '', consoleMethod: 'error' },
        fatal: { k: 'f', a: ['f'], fg: 'red', bg: '', consoleMethod: 'error' },
        head: { k: 'h', a: ['h'], fg: 'cyan', bg: '', consoleMethod: 'log', preBr: true, postBr: true },
        info: { k: 'i', a: ['i'], fg: 'white', bg: '', consoleMethod: 'info' },
        warn: { k: 'w', a: ['w'], fg: 'yellow', bg: '', consoleMethod: 'warn' },
        no: { k: 'n', a: ['n'], fg: 'gray', bg: '', consoleMethod: 'log' },
        yes: { k: 'y', a: ['y'], fg: 'green', bg: '', consoleMethod: 'log' }
    }

    static DEFAULT_OPTIONS = {
        prefix: '',
        epoch: false,
        preBr: false,
        postBr: false,
        promise: false,
        cycle: false,
        box: false,
        color: undefined,
        target: 'console',
        limit: undefined,
        chunkSize: 50,
        filePath: undefined,
        host: undefined
    }

    #options
    #buffer
    #console
    #host
    #cycleIndex = 0
    #fsPromise = null

    constructor(options = {}) {
        this.#options = { ...ChalkPack.DEFAULT_OPTIONS, ...options }
        if (this.#options.color === undefined) {
            this.#options.color = supportsColor()
        }
        this.#console = options.console || globalThis.console
        this.#host = getHostType(this.#options.host)
        this.#buffer = new CircularBuffer(this.#options.limit)
        this.#bindMethods()
    }

    get id() {
        return `CP.${ChalkPack.VERSION}`
    }

    get host() {
        return this.#host
    }

    get buffer() {
        return this.#buffer
    }

    setHostType(host) {
        this.#host = getHostType(host)
        return this.#host
    }

    configure(options = {}) {
        Object.assign(this.#options, options)
        if (options.limit !== undefined && options.limit !== this.#buffer.limit) {
            const existing = this.#buffer.toArray()
            this.#buffer = new CircularBuffer(options.limit)
            for (const entry of existing) {
                this.#buffer.push(entry)
            }
        }
        return this
    }

    br(count = 1) {
        for (let i = 0; i < count; i++) {
            this.#console.log('')
        }
        return this.#options.promise ? Promise.resolve() : undefined
    }

    kv(entries, options = {}) {
        const list = Array.isArray(entries) ? entries : [entries]
        const useColor = options.color ?? this.#options.color
        const formatted = list
            .map(({ k, v }) => `${style(String(k), { fg: 'blue', color: useColor })}: ${style(String(v), { fg: 'green', color: useColor })}`)
            .join(' | ')
        return this.log('info', [formatted], options)
    }

    log(level = 'info', args = [], callOptions = {}) {
        const def = ChalkPack.METHODS[level] || this.#resolveMethod(level) || ChalkPack.METHODS.info
        const opts = isPlainObject(callOptions)
            ? {
                ...this.#options,
                preBr: def.preBr ?? this.#options.preBr,
                postBr: def.postBr ?? this.#options.postBr,
                ...callOptions
            }
            : { ...this.#options }

        const resolvedArgs = (Array.isArray(args) ? args : [args]).map((item) =>
            isFunction(item) ? item() : item
        )

        const timestamp = Date.now()
        let text = formatArgs(resolvedArgs.length > 0 ? resolvedArgs : ['[log]'])
        if (opts.prefix) text = `${opts.prefix}${text}`
        if (opts.epoch) text = `${timestamp} ${text}`

        const entry = {
            level: def.k,
            name: this.#levelName(def),
            text,
            args: resolvedArgs,
            timestamp
        }
        this.#buffer.push(entry)

        if (opts.target !== 'array' && opts.target !== 'none') {
            this.#emitToConsole(def, text, resolvedArgs, opts)
        }

        return opts.promise ? Promise.resolve(entry) : entry
    }

    async writeLast(filePath = this.#options.filePath) {
        const last = this.#buffer.last()
        if (!last) return { written: false, path: filePath }
        const targetPath = this.#requirePath(filePath)
        const { fs, path } = await this.#loadFs()
        await fs.promises.mkdir(path.dirname(targetPath), { recursive: true })
        await fs.promises.appendFile(targetPath, `${this.#formatLine(last)}\n`, 'utf8')
        return { written: true, path: targetPath, entry: last }
    }

    async writeBatch(filePath = this.#options.filePath, { chunkSize = this.#options.chunkSize, drain = true } = {}) {
        const targetPath = this.#requirePath(filePath)
        const chunks = this.#buffer.chunks(chunkSize)
        if (chunks.length === 0) {
            return { chunks: 0, count: 0, path: targetPath }
        }

        const { fs, path } = await this.#loadFs()
        await fs.promises.mkdir(path.dirname(targetPath), { recursive: true })

        let totalCount = 0
        for (const chunk of chunks) {
            const payload = chunk.map((entry) => this.#formatLine(entry)).join('\n') + '\n'
            await fs.promises.appendFile(targetPath, payload, 'utf8')
            totalCount += chunk.length
        }

        if (drain) {
            this.#buffer.clear()
        }

        return { chunks: chunks.length, count: totalCount, path: targetPath }
    }

    #bindMethods() {
        for (const [name, def] of Object.entries(ChalkPack.METHODS)) {
            const fn = (...args) => this.log(name, args)
            this[name] = fn
            if (def.a) {
                for (const alias of def.a) {
                    this[alias] = fn
                }
            }
        }
    }

    #resolveMethod(level) {
        const key = String(level || '').toLowerCase()
        if (ChalkPack.METHODS[key]) return ChalkPack.METHODS[key]
        return Object.values(ChalkPack.METHODS).find((def) => def.k === key || def.a.includes(key))
    }

    #levelName(def) {
        return Object.keys(ChalkPack.METHODS).find((k) => ChalkPack.METHODS[k] === def) || 'info'
    }

    #nextCycleColor() {
        const color = CYCLE_COLORS[this.#cycleIndex % CYCLE_COLORS.length]
        this.#cycleIndex++
        return color
    }

    #emitToConsole(def, text, resolvedArgs, opts) {
        const postLog = this.#console[def.consoleMethod] || this.#console.log
        if (opts.preBr) this.#console.log('')

        const fg = opts.cycle ? this.#nextCycleColor() : def.fg
        const useColor = Boolean(opts.color && this.#host === 'node')

        let output = text
        if (opts.box) {
            output = boxen(output, { title: this.#levelName(def).toUpperCase() })
        }
        output = style(output, { fg, bg: def.bg, color: useColor })

        // In browser, pass raw objects alongside text when non-string args exist so DevTools can inspect them
        if (this.#host === 'browser' && resolvedArgs.some((a) => typeof a === 'object' && a !== null)) {
            postLog.call(this.#console, output, ...resolvedArgs)
        }
        else {
            postLog.call(this.#console, output)
        }

        if (opts.postBr) this.#console.log('')
    }

    #formatLine(entry) {
        return `[${new Date(entry.timestamp).toISOString()}] [${entry.name.toUpperCase()}] ${entry.text}`
    }

    #requirePath(filePath) {
        if (!filePath) {
            throw new Error('A filePath is required for disk persistence')
        }
        return filePath
    }

    async #loadFs() {
        if (!isNode()) {
            throw new Error('Disk persistence is only supported in Node.js')
        }
        if (!this.#fsPromise) {
            this.#fsPromise = Promise.all([import('node:fs'), import('node:path')]).then(([fs, path]) => ({
                fs: fs.default || fs,
                path: path.default || path
            }))
        }
        return this.#fsPromise
    }
}
