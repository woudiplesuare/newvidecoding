/**
 * Offline smoke test for the creator-history aggregation.
 *
 * Applies the real Drizzle migrations to an in-memory SQLite database, inserts
 * launches with controlled creators and block timestamps, and asserts that the
 * production `computeCreatorStats` query reports correct launch counts,
 * frequency windows, first/last seen timestamps and serial-deployer flags.
 *
 * Run: npm run smoke:stats
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { loadCreatorStats, loadNodeBetterSqlite3 } from './lib.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const { computeCreatorStats } = await loadCreatorStats()
const Database = loadNodeBetterSqlite3()

// ---------------------------------------------------------------------------
// In-memory database with the real schema (from the checked-in migrations)
// ---------------------------------------------------------------------------
const sqlite = new Database(':memory:')
sqlite.pragma('foreign_keys = ON')
const migrationsDir = join(root, 'drizzle')
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
  const migration = readFileSync(join(migrationsDir, file), 'utf8')
  for (const statement of migration.split('--> statement-breakpoint')) {
    if (statement.trim()) sqlite.exec(statement)
  }
}
const db = drizzle(sqlite)

const NOW = Date.now()
const MINUTE = 60_000
const HOUR = 60 * MINUTE

const insert = sqlite.prepare(
  `INSERT INTO launches (token_address, chain, name, symbol, creator_address, launched_at, detected_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
)
let seq = 0
function addLaunch({ creator, launchedAt, detectedAt = NOW, chain = 'solana' }) {
  seq++
  insert.run(`Mint${seq}`, chain, `Token ${seq}`, `TK${seq}`, creator, launchedAt ?? null, detectedAt)
}

// Fresh creator: one launch 5 minutes ago.
addLaunch({ creator: 'FreshWallet', launchedAt: NOW - 5 * MINUTE })

// Established creator: 3 launches spread over days, none recent.
addLaunch({ creator: 'VeteranWallet', launchedAt: NOW - 72 * HOUR })
addLaunch({ creator: 'VeteranWallet', launchedAt: NOW - 48 * HOUR })
addLaunch({ creator: 'VeteranWallet', launchedAt: NOW - 30 * HOUR })

// Token farm: 4 launches inside the last hour.
for (let i = 0; i < 4; i++) addLaunch({ creator: 'FarmWallet', launchedAt: NOW - i * 10 * MINUTE })

// Slow farm: 8 launches spread over the last 24h, only one in the last hour.
for (let i = 0; i < 8; i++) addLaunch({ creator: 'SlowFarm', launchedAt: NOW - i * 3 * HOUR })

// Legacy row without a block timestamp: must fall back to detected_at.
addLaunch({ creator: 'LegacyWallet', launchedAt: null, detectedAt: NOW - 30 * MINUTE })

// Same address on another chain: must not leak into solana stats.
addLaunch({ creator: 'FreshWallet', launchedAt: NOW - 2 * MINUTE, chain: 'base' })

let passed = 0
const check = (label, fn) => {
  fn()
  passed++
  console.log(`  ✔ ${label}`)
}

console.log('Creator-stats smoke test')

const stats = computeCreatorStats(
  db,
  ['FreshWallet', 'VeteranWallet', 'FarmWallet', 'SlowFarm', 'LegacyWallet', 'GhostWallet'],
  'solana',
  NOW
)

check('fresh creator: single launch, not serial', () => {
  const s = stats.get('FreshWallet')
  assert.deepEqual(s, {
    launchCount: 1,
    launchesLastHour: 1,
    launchesLast24h: 1,
    firstSeenAt: NOW - 5 * MINUTE,
    lastSeenAt: NOW - 5 * MINUTE,
    isSerial: false
  })
})

check('veteran creator: full history, no recent activity, not serial', () => {
  const s = stats.get('VeteranWallet')
  assert.equal(s.launchCount, 3)
  assert.equal(s.launchesLastHour, 0)
  assert.equal(s.launchesLast24h, 0)
  assert.equal(s.firstSeenAt, NOW - 72 * HOUR)
  assert.equal(s.lastSeenAt, NOW - 30 * HOUR)
  assert.equal(s.isSerial, false)
})

check('token farm: 4 launches in the last hour is serial', () => {
  const s = stats.get('FarmWallet')
  assert.equal(s.launchCount, 4)
  assert.equal(s.launchesLastHour, 4)
  assert.equal(s.launchesLast24h, 4)
  assert.equal(s.isSerial, true)
})

check('slow farm: 8 launches in 24h is serial even with a quiet hour', () => {
  const s = stats.get('SlowFarm')
  assert.equal(s.launchCount, 8)
  assert.equal(s.launchesLastHour, 1)
  assert.equal(s.launchesLast24h, 8)
  assert.equal(s.isSerial, true)
})

check('rows without block time fall back to detection time', () => {
  const s = stats.get('LegacyWallet')
  assert.equal(s.launchCount, 1)
  assert.equal(s.launchesLastHour, 1)
  assert.equal(s.firstSeenAt, NOW - 30 * MINUTE)
})

check('unknown creators are absent from the result map', () => {
  assert.equal(stats.has('GhostWallet'), false)
})

check('stats are scoped per chain', () => {
  const base = computeCreatorStats(db, ['FreshWallet'], 'base', NOW)
  assert.equal(base.get('FreshWallet').launchCount, 1)
  assert.equal(stats.get('FreshWallet').launchCount, 1)
})

check('empty creator list short-circuits', () => {
  assert.equal(computeCreatorStats(db, [], 'solana', NOW).size, 0)
})

console.log(`\nAll ${passed} checks passed.`)
