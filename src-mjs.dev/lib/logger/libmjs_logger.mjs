// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
// (none)

// 2p
import { ansi_boxen, ANSI_FG, ansi_style } from '../ansi/libmjs_ansi.mjs'
import { arg_get_opt } from '../arg/libmjs_arg.mjs'
import { cbuf_chunks, cbuf_clear, cbuf_create, cbuf_last, cbuf_push, cbuf_to_array } from '../buffer/libmjs_circular_buffer.mjs'
import { env_host_type, env_is_node, env_supports_color } from '../host/libmjs_env.mjs'
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_format_args, is_function, is_plain_object } from '../is/libmjs_is.mjs'

// 3p
// (none)

const CYCLE_COLORS= Object.freeze(Object.keys(ANSI_FG))

export const LOG_VERSION= '1.0.0'

export const LOG_METHODS= Object.freeze({
    error: Object.freeze({ k: 'e', a: Object.freeze(['e']), fg: 'red', bg: '', console_method: 'error' }),
    fatal: Object.freeze({ k: 'f', a: Object.freeze(['f']), fg: 'red', bg: '', console_method: 'error' }),
    head: Object.freeze({ k: 'h', a: Object.freeze(['h']), fg: 'cyan', bg: '', console_method: 'log', pre_br: true, post_br: true }),
    info: Object.freeze({ k: 'i', a: Object.freeze(['i']), fg: 'white', bg: '', console_method: 'info' }),
    warn: Object.freeze({ k: 'w', a: Object.freeze(['w']), fg: 'yellow', bg: '', console_method: 'warn' }),
    no: Object.freeze({ k: 'n', a: Object.freeze(['n']), fg: 'gray', bg: '', console_method: 'log' }),
    yes: Object.freeze({ k: 'y', a: Object.freeze(['y']), fg: 'green', bg: '', console_method: 'log' })
})

export const LOG_DEFAULT_OPTIONS= Object.freeze({
    prefix: '',
    epoch: false,
    pre_br: false,
    post_br: false,
    promise: false,
    cycle: false,
    box: false,
    color: undefined,
    target: 'console',
    limit: undefined,
    chunk_size: 50,
    file_path: undefined,
    host: undefined
})

function resolve_method(level) {
    var key= String(level || '').toLowerCase()
    if (Object.hasOwn(LOG_METHODS, key)) return LOG_METHODS[key]
    return Object.values(LOG_METHODS).find((def) => def.k === key || def.a.includes(key))
}

function resolve_level_name(def) {
    return Object.keys(LOG_METHODS).find((k) => LOG_METHODS[k] === def) || 'info'
}

function format_disk_line(entry) {
    return `[${new Date(entry.timestamp).toISOString()}] [${entry.name.toUpperCase()}] ${entry.text}`
}

async function load_node_fs(ctx) {
    invariant(env_is_node(), 'load_node_fs: disk persistence is only supported in Node.js')
    if (!ctx.fs_promise) {
        ctx.fs_promise= Promise.all([import('node:fs'), import('node:path')]).then(([fs, path]) => ({
            fs: fs.default || fs,
            path: path.default || path
        }))
    }
    return ctx.fs_promise
}

export function log_create(options= {}) {
    var opts= Object.create(null)
    for (var key of Object.keys(LOG_DEFAULT_OPTIONS)) {
        opts[key]= arg_get_opt(options, key, LOG_DEFAULT_OPTIONS[key])
    }
    if (opts.color === undefined) {
        opts.color= env_supports_color()
    }

    return {
        id: `CP.${LOG_VERSION}`,
        options: opts,
        console: arg_get_opt(options, 'console', globalThis.console),
        host: env_host_type(opts.host),
        buffer: cbuf_create(opts.limit),
        cycle_index: 0,
        fs_promise: null
    }
}

/**
 * Go-style unified accessor for host type.
 */
export function log_host_type(ctx, val= undefined) {
    invariant(ctx && typeof ctx === 'object', 'log_host_type: valid ctx required')
    if (val !== undefined) {
        ctx.host= env_host_type(val)
        return ctx.host
    }
    return ctx.host
}

export function log_configure(ctx, options= {}) {
    invariant(ctx && typeof ctx === 'object', 'log_configure: valid ctx required')
    if (!is_plain_object(options)) return ctx

    for (var key of Object.keys(LOG_DEFAULT_OPTIONS)) {
        if (Object.hasOwn(options, key) && options[key] !== undefined) {
            ctx.options[key]= options[key]
        }
    }

    if (Object.hasOwn(options, 'limit') && options.limit !== ctx.buffer.limit) {
        var existing= cbuf_to_array(ctx.buffer)
        ctx.buffer= cbuf_create(options.limit)
        for (var entry of existing) {
            cbuf_push(ctx.buffer, entry)
        }
    }
    return ctx
}

export function log_br(ctx, count= 1) {
    invariant(ctx && typeof ctx === 'object', 'log_br: valid ctx required')
    for (var i= 0; i < count; i++) {
        ctx.console.log('')
    }
    return ctx.options.promise ? Promise.resolve() : undefined
}

export function log_kv(ctx, entries, options= {}) {
    invariant(ctx && typeof ctx === 'object', 'log_kv: valid ctx required')
    var list= Array.isArray(entries) ? entries : [entries]
    var use_color= arg_get_opt(options, 'color', ctx.options.color)
    var formatted= list
        .map(({ k, v }) => {
            var k_str= ansi_style(String(k), { fg: 'blue', color: use_color })
            var v_str= ansi_style(String(v), { fg: 'green', color: use_color })
            return `${k_str}: ${v_str}`
        })
        .join(' | ')
    return log_write(ctx, 'info', [formatted], options)
}

export function log_write(ctx, level= 'info', args= [], call_options= {}) {
    invariant(ctx && typeof ctx === 'object', 'log_write: valid ctx required')
    var def= resolve_method(level) || LOG_METHODS.info
    var opts= Object.assign(Object.create(null), ctx.options, {
        pre_br: def.pre_br ?? ctx.options.pre_br,
        post_br: def.post_br ?? ctx.options.post_br
    })
    if (is_plain_object(call_options)) {
        for (var key of Object.keys(LOG_DEFAULT_OPTIONS)) {
            if (Object.hasOwn(call_options, key) && call_options[key] !== undefined) {
                opts[key]= call_options[key]
            }
        }
    }

    var resolved_args= (Array.isArray(args) ? args : [args]).map((item) =>
        is_function(item) ? item() : item
    )

    var timestamp= Date.now()
    var text= is_format_args(resolved_args.length > 0 ? resolved_args : ['[log]'])
    if (opts.prefix) text= `${opts.prefix}${text}`
    if (opts.epoch) text= `${timestamp} ${text}`

    var entry= {
        level: def.k,
        name: resolve_level_name(def),
        text: text,
        args: resolved_args,
        timestamp: timestamp
    }
    cbuf_push(ctx.buffer, entry)

    if (opts.target !== 'array' && opts.target !== 'none') {
        var post_log= ctx.console[def.console_method] || ctx.console.log
        if (opts.pre_br) ctx.console.log('')

        var fg= opts.cycle
            ? CYCLE_COLORS[ctx.cycle_index++ % CYCLE_COLORS.length]
            : def.fg
        var use_color= Boolean(opts.color && ctx.host === 'node')

        var output= opts.box
            ? ansi_boxen(text, { title: entry.name.toUpperCase() })
            : text
        output= ansi_style(output, { fg: fg, bg: def.bg, color: use_color })

        if (ctx.host === 'browser' && resolved_args.some((a) => typeof a === 'object' && a !== null)) {
            post_log.call(ctx.console, output, ...resolved_args)
        }
        else {
            post_log.call(ctx.console, output)
        }

        if (opts.post_br) ctx.console.log('')
    }

    return opts.promise ? Promise.resolve(entry) : entry
}

export async function log_write_last(ctx, file_path= undefined) {
    invariant(ctx && typeof ctx === 'object', 'log_write_last: valid ctx required')
    var target_path= file_path !== undefined ? file_path : ctx.options.file_path
    var last= cbuf_last(ctx.buffer)
    if (!last) return { written: false, path: target_path }

    invariant(Boolean(target_path), 'log_write_last: file_path is required')
    var { fs, path }= await load_node_fs(ctx)
    await fs.promises.mkdir(path.dirname(target_path), { recursive: true })
    await fs.promises.appendFile(target_path, `${format_disk_line(last)}\n`, 'utf8')
    return { written: true, path: target_path, entry: last }
}

export async function log_write_batch(ctx, file_path= undefined, options= {}) {
    invariant(ctx && typeof ctx === 'object', 'log_write_batch: valid ctx required')
    var target_path= file_path !== undefined ? file_path : ctx.options.file_path
    invariant(Boolean(target_path), 'log_write_batch: file_path is required')

    var chunk_size= arg_get_opt(options, 'chunk_size', ctx.options.chunk_size)
    var drain= arg_get_opt(options, 'drain', true)
    var chunks= cbuf_chunks(ctx.buffer, chunk_size)
    if (chunks.length === 0) {
        return { chunks: 0, count: 0, path: target_path }
    }

    var { fs, path }= await load_node_fs(ctx)
    await fs.promises.mkdir(path.dirname(target_path), { recursive: true })

    var total_count= 0
    for (var chunk of chunks) {
        var payload= chunk.map((entry) => format_disk_line(entry)).join('\n') + '\n'
        await fs.promises.appendFile(target_path, payload, 'utf8')
        total_count += chunk.length
    }

    if (drain) {
        cbuf_clear(ctx.buffer)
    }

    return { chunks: chunks.length, count: total_count, path: target_path }
}
