require('dotenv').config()
const path = require('path')
const { PrismaClient } = require('@prisma/client')
const { installNodeSqliteDriver } = require('./nodeSqliteDriver')

// Use Node.js's built-in SQLite instead of better-sqlite3's compiled .node file,
// which Windows Smart App Control / Application Control can block.
// Must run before @prisma/adapter-better-sqlite3 is loaded.
const usingNodeSqlite = installNodeSqliteDriver()
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')

// Resolve absolute path to SQLite database file
const dbPath = path.resolve(__dirname, '../dev.db')

// PrismaBetterSqlite3 in Prisma v7 accepts a config object with url
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })

const prisma = new PrismaClient({ adapter })

console.log(`[database] ${dbPath} via ${usingNodeSqlite ? "Node.js built-in SQLite" : "better-sqlite3"}`)

module.exports = prisma
