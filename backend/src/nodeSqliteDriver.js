// Stand-in for the `better-sqlite3` package, built on Node.js's own SQLite
// support (node:sqlite, Node 22.16+ / 24+).
//
// Why: better-sqlite3 ships a compiled .node file, and Windows Smart App
// Control / Application Control can block it ("An Application Control policy
// has blocked this file"). node:sqlite is part of Node itself, so nothing
// extra has to be allowed.
//
// It only implements what @prisma/adapter-better-sqlite3 uses:
//   new Database(path, options), db.defaultSafeIntegers(), db.prepare(sql),
//   db.exec(sql), db.close(), stmt.bind(args), stmt.reader, stmt.run(),
//   stmt.columns(), stmt.raw().all()
const Module = require('module')

// SQLite result codes -> the names better-sqlite3 puts in error.code,
// which the Prisma adapter uses to recognise unique/null/foreign key errors.
const EXTENDED_CODES = {
  275: 'SQLITE_CONSTRAINT_CHECK',
  531: 'SQLITE_CONSTRAINT_COMMITHOOK',
  787: 'SQLITE_CONSTRAINT_FOREIGNKEY',
  1043: 'SQLITE_CONSTRAINT_FUNCTION',
  1299: 'SQLITE_CONSTRAINT_NOTNULL',
  1555: 'SQLITE_CONSTRAINT_PRIMARYKEY',
  1811: 'SQLITE_CONSTRAINT_TRIGGER',
  2067: 'SQLITE_CONSTRAINT_UNIQUE',
  2323: 'SQLITE_CONSTRAINT_VTAB',
  2579: 'SQLITE_CONSTRAINT_ROWID',
  261: 'SQLITE_BUSY_RECOVERY',
  517: 'SQLITE_BUSY_SNAPSHOT',
  773: 'SQLITE_BUSY_TIMEOUT',
  262: 'SQLITE_LOCKED_SHAREDCACHE'
}
const PRIMARY_CODES = {
  1: 'SQLITE_ERROR', 2: 'SQLITE_INTERNAL', 3: 'SQLITE_PERM', 4: 'SQLITE_ABORT',
  5: 'SQLITE_BUSY', 6: 'SQLITE_LOCKED', 7: 'SQLITE_NOMEM', 8: 'SQLITE_READONLY',
  9: 'SQLITE_INTERRUPT', 10: 'SQLITE_IOERR', 11: 'SQLITE_CORRUPT', 12: 'SQLITE_NOTFOUND',
  13: 'SQLITE_FULL', 14: 'SQLITE_CANTOPEN', 15: 'SQLITE_PROTOCOL', 16: 'SQLITE_EMPTY',
  17: 'SQLITE_SCHEMA', 18: 'SQLITE_TOOBIG', 19: 'SQLITE_CONSTRAINT', 20: 'SQLITE_MISMATCH',
  21: 'SQLITE_MISUSE', 22: 'SQLITE_NOLFS', 23: 'SQLITE_AUTH', 24: 'SQLITE_FORMAT',
  25: 'SQLITE_RANGE', 26: 'SQLITE_NOTADB'
}

function codeName(errcode) {
  if (typeof errcode !== 'number') return 'SQLITE_ERROR'
  return EXTENDED_CODES[errcode] || PRIMARY_CODES[errcode & 0xff] || 'SQLITE_ERROR'
}

// Re-throw node:sqlite errors in the shape better-sqlite3 uses
function rethrow(err) {
  if (err && err.code === 'ERR_SQLITE_ERROR') {
    const e = new Error(err.message)
    e.code = codeName(err.errcode)
    e.errcode = err.errcode
    throw e
  }
  throw err
}

// better-sqlite3 returns BLOBs as Buffers; node:sqlite returns Uint8Arrays
function fixRow(row) {
  for (let i = 0; i < row.length; i++) {
    const v = row[i]
    if (v instanceof Uint8Array && !Buffer.isBuffer(v)) row[i] = Buffer.from(v.buffer, v.byteOffset, v.byteLength)
  }
  return row
}

let sqlite = null

class Statement {
  constructor(database, sql) {
    try {
      this._stmt = database._db.prepare(sql)
      this._stmt.setReadBigInts(database._safeIntegers)
      this._columns = this._stmt.columns()
    } catch (err) { rethrow(err) }
    this._args = []
    this._raw = false
    // true when the statement returns rows (SELECT, ... RETURNING)
    this.reader = this._columns.length > 0
  }

  bind(args) {
    this._args = Array.isArray(args) ? args : [args]
    return this
  }

  run() {
    try {
      const result = this._stmt.run(...this._args)
      return { changes: Number(result.changes), lastInsertRowid: result.lastInsertRowid }
    } catch (err) { rethrow(err) }
  }

  columns() {
    return this._columns.map(c => ({
      name: c.name,
      column: c.column ?? null,
      table: c.table ?? null,
      database: c.database ?? null,
      type: c.type ?? null
    }))
  }

  raw(toggle = true) {
    this._raw = toggle
    return this
  }

  all() {
    try {
      this._stmt.setReturnArrays(this._raw)
      const rows = this._stmt.all(...this._args)
      return this._raw ? rows.map(fixRow) : rows
    } catch (err) { rethrow(err) }
  }
}

class Database {
  constructor(filename, options = {}) {
    const opts = { timeout: typeof options.timeout === 'number' ? options.timeout : 5000 }
    if (options.readonly) opts.readOnly = true
    try {
      this._db = new sqlite.DatabaseSync(filename, opts)
    } catch (err) { rethrow(err) }
    this._safeIntegers = false
  }

  defaultSafeIntegers(toggle = true) {
    this._safeIntegers = toggle
    return this
  }

  prepare(sql) {
    return new Statement(this, sql)
  }

  exec(sql) {
    try { this._db.exec(sql) } catch (err) { rethrow(err) }
    return this
  }

  close() {
    this._db.close()
    return this
  }
}

// Does this Node.js have node:sqlite with everything the stand-in needs?
function nodeSqliteSupported() {
  try {
    sqlite = require('node:sqlite')
    const probe = new sqlite.DatabaseSync(':memory:')
    const stmt = probe.prepare('SELECT 1')
    const ok = ['columns', 'setReturnArrays', 'setReadBigInts'].every(fn => typeof stmt[fn] === 'function')
    probe.close()
    return ok
  } catch {
    return false
  }
}

// Make require('better-sqlite3') return the stand-in. Must run before
// @prisma/adapter-better-sqlite3 is loaded.
// Set SQLITE_DRIVER=better-sqlite3 in .env to use the original driver instead.
function installNodeSqliteDriver() {
  if (process.env.SQLITE_DRIVER === 'better-sqlite3') return false
  if (!nodeSqliteSupported()) {
    console.warn(
      `[database] Node.js ${process.version} has no usable node:sqlite, so the better-sqlite3 driver is used. ` +
      'If Windows blocks it, update Node.js to version 22.16 or newer (or 24+).'
    )
    return false
  }
  const originalLoad = Module._load
  Module._load = function (request, parent, isMain) {
    if (request === 'better-sqlite3') return Database
    return originalLoad.call(this, request, parent, isMain)
  }
  return true
}

module.exports = { Database, installNodeSqliteDriver }
