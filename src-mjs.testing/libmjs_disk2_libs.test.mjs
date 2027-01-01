// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// 2p
import { arg_parse } from '../src-mjs.dev/lib/arg/libmjs_arg.mjs'
import { db_all, db_close, db_exec, db_get, db_open, db_put_metadata, db_run } from '../src-mjs.dev/lib/db/libmjs_sqlite.mjs'
import {
    flow_elapsed,
    flow_format_duration,
    flow_format_timestamp,
    flow_now,
    flow_sleep,
    flow_try
} from '../src-mjs.dev/lib/flow/libmjs_flow.mjs'
import {
    fs_collect_entries,
    fs_dir,
    fs_exists,
    fs_file_metadata,
    fs_full_path,
    fs_missing,
    fs_mkdir,
    fs_resolve,
    fs_stat
} from '../src-mjs.dev/lib/fs/libmjs_fs.mjs'
import { git_add, git_commit, git_exec, git_init, git_repo, git_status } from '../src-mjs.dev/lib/git/libmjs_git.mjs'
import { env_app_paths, env_is_main, env_os_name } from '../src-mjs.dev/lib/host/libmjs_env.mjs'
import { str_safe_filename, str_snake_case } from '../src-mjs.dev/lib/str/libmjs_str.mjs'

// 3p
// (none)

test('host: env_app_paths, env_os_name, env_is_main', () => {
    var paths= env_app_paths('disk2sql')
    assert.ok(paths.data.includes('disk2sql-nodejs'))
    assert.ok(paths.cache.includes('disk2sql-nodejs'))
    assert.ok(paths.temp.includes('disk2sql-nodejs'))

    assert.equal(env_os_name('win32', '10.0.22631'), 'Windows 11')
    assert.equal(env_os_name('win32', '10.0.19045'), 'Windows 10')
    assert.equal(env_os_name('linux', '6.8.0'), 'Linux')

    assert.equal(typeof env_is_main(import.meta), 'boolean')
    assert.equal(env_is_main({ main: false, url: 'file:///other.mjs' }), false)
    assert.equal(env_is_main({ main: true, url: 'file:///test.mjs' }), true)
})

test('arg: arg_parse supports boolean, string, and int coercion', () => {
    var parsed= arg_parse(
        {
            verbose: { type: 'boolean', short: 'v' },
            from: { type: 'string', short: 'f' },
            microsleep: { type: 'int', short: 'm' }
        },
        { args: ['-v', '--from', './src', '-m', '250', 'extra'] }
    )
    assert.equal(parsed.ok, true)
    assert.equal(parsed.values.verbose, true)
    assert.equal(parsed.values.from, './src')
    assert.equal(parsed.values.microsleep, 250)
    assert.deepEqual(parsed.positionals, ['extra'])

    var bad= arg_parse({ count: { type: 'int' } }, { args: ['--count', 'abc'] })
    assert.equal(bad.ok, false)
    assert.ok(bad.error instanceof TypeError)
})

test('flow: flow_try, flow_sleep, timing & formatters', async () => {
    var ok_res= await flow_try(async () => 42)
    assert.deepEqual(ok_res, { ok: true, value: 42, error: null })

    var caught= null
    var err_res= await flow_try(
        async () => { throw new Error('boom') },
        (e) => { caught= e.message }
    )
    assert.equal(err_res.ok, false)
    assert.equal(caught, 'boom')

    var t0= flow_now()
    await flow_sleep(15)
    assert.ok(flow_elapsed(t0) >= 5)

    assert.equal(flow_format_duration(65432), '01:05.432')
    assert.match(flow_format_timestamp(new Date(2027, 0, 2, 3, 4, 5)), /^2027-01-02-03:04:05$/)
})

test('str: str_snake_case and str_safe_filename', () => {
    assert.equal(str_snake_case('hello-world/foo.bar'), 'hello_world_foo_bar')
    var name= str_safe_filename('foo/bar.txt', 'db')
    assert.ok(name.endsWith('_foo_bar_txt.db'))
})

test('fs: mkdir, exists, missing, metadata, and recursive entries', async () => {
    var tmp_root= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-fs-'))
    try {
        var sub= fs_full_path(tmp_root, 'a', 'b')
        await fs_mkdir(sub)
        assert.equal(await fs_exists(sub), true)
        assert.equal(await fs_missing(fs_full_path(sub, 'nope.txt')), true)

        var file_path= fs_resolve(sub, 'hello.txt')
        await fs.writeFile(file_path, 'hello', 'utf8')

        var stat_obj= await fs_stat(file_path)
        var meta= await fs_file_metadata(file_path, stat_obj)
        assert.equal(meta.path, file_path)
        assert.equal(meta.size, 5)
        assert.equal(meta.isDirectory, false)
        assert.equal(typeof meta.modifiedAt, 'number')

        var top_dir= await fs_dir(tmp_root)
        assert.equal(top_dir.length, 1)

        var files= await fs_collect_entries(tmp_root, { include_dirs: false })
        assert.equal(files.length, 1)
        assert.equal(files[0].name, 'hello.txt')
    }
    finally {
        await fs.rm(tmp_root, { recursive: true, force: true })
    }
})

test('db: node:sqlite helpers and db_put_metadata', () => {
    var db= db_open(':memory:')
    try {
        db_exec(db, 'CREATE TABLE metadata (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE, value TEXT)')
        db_put_metadata(db, 'version', '1')
        db_put_metadata(db, 'version', '2')

        var row= db_get(db, 'SELECT key, value FROM metadata WHERE key = ?', 'version')
        assert.equal(row.value, '2')

        db_run(db, 'INSERT INTO metadata (key, value) VALUES (?, ?)', 'app', 'disk2sql')
        var all= db_all(db, 'SELECT key FROM metadata ORDER BY key ASC')
        assert.deepEqual(all.map((r) => r.key), ['app', 'version'])
    }
    finally {
        db_close(db)
    }
})

test('git: git_repo, git_init, git_add, git_commit, git_status', async () => {
    var tmp_repo= await fs.mkdtemp(path.join(os.tmpdir(), 'libmjs-git-'))
    try {
        var repo= git_repo(tmp_repo)
        var init_res= await git_init(repo)
        assert.equal(init_res.ok, true)

        await git_exec(repo, ['config', 'user.email', 'test@example.com'])
        await git_exec(repo, ['config', 'user.name', 'Test User'])

        await fs.writeFile(path.join(tmp_repo, 'note.txt'), 'hi', 'utf8')
        var status_before= await git_status(repo)
        assert.equal(status_before.ok, true)
        assert.match(status_before.stdout, /note\.txt/)

        var add_res= await git_add(repo, 'note.txt')
        assert.equal(add_res.ok, true)

        var commit_res= await git_commit(repo, 'initial commit')
        assert.equal(commit_res.ok, true)

        var status_after= await git_status(repo)
        assert.equal(status_after.stdout, '')
    }
    finally {
        await fs.rm(tmp_repo, { recursive: true, force: true })
    }
})
