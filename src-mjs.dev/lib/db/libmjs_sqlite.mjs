// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) Matthew & Contributors — Free Software (GNU GPLv3)

// 1p
import { DatabaseSync } from 'node:sqlite'

// 2p
import { invariant } from '../internal/libmjs_invariant.mjs'
import { is_string } from '../is/libmjs_is.mjs'

// 3p
// (none)

/**
 * Open a SQLite database via 1p node:sqlite (replaces 3p sqlite3).
 */
export function db_open(db_path= ':memory:') {
    invariant(is_string(db_path) && db_path.length > 0, 'db_open: db_path must be a non-empty string')
    return new DatabaseSync(db_path)
}

/**
 * Execute raw SQL statements (DDL, multi-statement scripts).
 */
export function db_exec(db, sql) {
    invariant(db && typeof db.exec === 'function', 'db_exec: valid db instance required')
    invariant(is_string(sql), 'db_exec: sql must be a string')
    db.exec(sql)
}

/**
 * Prepare a reusable SQLite statement.
 */
export function db_prepare(db, sql) {
    invariant(db && typeof db.prepare === 'function', 'db_prepare: valid db instance required')
    invariant(is_string(sql), 'db_prepare: sql must be a string')
    return db.prepare(sql)
}

/**
 * Prepare and run a mutating SQL statement with positional/named params.
 */
export function db_run(db, sql, ...params) {
    return db_prepare(db, sql).run(...params)
}

/**
 * Prepare and fetch a single row.
 */
export function db_get(db, sql, ...params) {
    return db_prepare(db, sql).get(...params)
}

/**
 * Prepare and fetch all matching rows.
 */
export function db_all(db, sql, ...params) {
    return db_prepare(db, sql).all(...params)
}

/**
 * Upsert a key/value pair into a `metadata(key, value)` table.
 */
export function db_put_metadata(db, key, value) {
    invariant(is_string(key) && key.length > 0, 'db_put_metadata: key must be a non-empty string')
    return db_run(
        db,
        `INSERT INTO metadata (key, value)
         VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        key,
        String(value)
    )
}

/**
 * Close an open SQLite database connection.
 */
export function db_close(db) {
    if (db && typeof db.close === 'function') {
        db.close()
    }
}
