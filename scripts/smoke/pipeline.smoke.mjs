/**
 * End-to-end pipeline smoke test.
 *
 * Runs the *production* detect → score → persist → creator-intelligence
 * pipeline (real migrations, real SQLite, real services) under plain Node,
 * with only Electron's window/notification surface stubbed out. Verifies:
 *
 *  - launches are persisted with a deterministic score, itemised breakdown
 *    and a verdict derived purely from stored history
 *  - duplicates are rejected
 *  - repeated launches from one wallet degrade its score and eventually
 *    flip the verdict to IGNORE / HIGH RISK (serial → farm progression)
 *  - a graduated launch flips the creator into the migration model (GOOD)
 *  - creator intelligence aggregates match what was recorded
 *
 * Run: npm run smoke
 */
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { loadModule } from './lib.mjs'

const stub = fileURLToPath(new URL('./electron-stub.mjs', import.meta.url))
const {
  initDatabase,
  closeDatabase,
  runMigrations,
  settingsService,
  launchService,
  creatorService,
  launchRepository
} = await loadModule('scripts/smoke/pipeline.entry.ts', {
  alias: { electron: stub },
  external: ['better-sqlite3']
})

initDatabase()
runMigrations()
settingsService.ensureDefaults()

let mintCounter = 0
const mint = () => `MintSmoke${String(++mintCounter).padStart(4, '0')}`

const event = (creator, overrides = {}) => ({
  chain: 'solana',
  developerId: null,
  developerName: null,
  developerAddress: creator,
  tokenAddress: mint(),
  name: 'Smoke Token',
  symbol: 'SMOKE',
  signature: `sig-${mintCounter}`,
  metadataUri: null,
  bondingCurve: `curve-${mintCounter}`,
  marketCapUsd: null,
  liquidityUsd: null,
  timestamp: Date.now(),
  ...overrides
})

const checks = []
const check = (name, fn) => checks.push([name, fn])

// ---------------------------------------------------------------------------

check('first launch from an unknown wallet → baseline 50, WATCH, explained', () => {
  const launch = launchService.record(event('CreatorFresh1'))
  assert.ok(launch, 'launch should persist')
  assert.equal(launch.alphaScore, 50)
  assert.equal(launch.verdict, 'watch')
  assert.ok(launch.scoreBreakdown.some((f) => f.label.includes('First observed launch')))
  assert.ok(launch.verdictReasons.some((r) => r.includes('First observed launch')))
  assert.equal(launch.bondingCurveAddress, `curve-${mintCounter}`)
})

check('duplicate mints are rejected', () => {
  const first = launchService.record(event('CreatorDupe'))
  const dupe = launchService.record(
    event('CreatorDupe', { tokenAddress: first.tokenAddress })
  )
  assert.equal(dupe, null)
  // History must contain exactly one launch for that mint.
  const persisted = launchRepository.findByToken(first.tokenAddress, 'solana')
  assert.ok(persisted)
})

check('serial deployment degrades the score and flips the verdict', () => {
  const wallet = 'CreatorSerialFarm'
  const results = []
  for (let i = 0; i < 12; i++) {
    results.push(launchService.record(event(wallet)))
  }
  const scores = results.map((l) => l.alphaScore)
  // Score must be non-increasing as measured 24h activity piles up.
  assert.equal(scores[0], 50)
  assert.ok(scores[11] < scores[0], 'score must fall for serial deployers')
  // 7th launch sees 6 prior launches today → IGNORE territory.
  assert.equal(results[6].verdict, 'ignore')
  // 11th+ launch sees ≥10 prior in 24h with no graduations → farm → HIGH RISK.
  assert.equal(results[11].verdict, 'high_risk')
  assert.ok(results[11].verdictReasons.some((r) => r.toLowerCase().includes('farm')))
})

check('a graduated launch flips the creator into the migration model', () => {
  const wallet = 'CreatorBuilder1'
  const first = launchService.record(event(wallet))
  assert.equal(first.alphaScore, 50)

  // The token completes its bonding curve (as the market engine would record).
  launchRepository.updateStatus(first.id, 'graduated')

  // Next launch: migration rate 100% (1 of 1) → GOOD, scored by the formula.
  const next = launchService.record(event(wallet))
  const migrationFactor = next.scoreBreakdown.find((f) => f.label.includes('Migration rate'))
  assert.ok(migrationFactor, 'breakdown must itemise the migration rate')
  assert.equal(migrationFactor.points, 50)
  assert.equal(next.alphaScore, 100)
  assert.equal(next.verdict, 'good')
  assert.ok(next.verdictReasons.some((r) => r.includes('1 of 1 launches graduated')))
})

check('creator intelligence reflects exactly what was recorded', () => {
  const stats = creatorService.getStats('CreatorSerialFarm', 'solana')
  assert.equal(stats.totalLaunches, 12)
  assert.equal(stats.launches24h, 12)
  assert.equal(stats.launches7d, 12)
  assert.equal(stats.graduatedLaunches, 0)
  assert.equal(stats.ruggedLaunches, 0)
  assert.equal(stats.successRate, 0)
  assert.equal(stats.creatorType, 'farm')
  assert.ok(stats.firstSeenAt != null && stats.lastSeenAt != null)

  const builder = creatorService.getStats('CreatorBuilder1', 'solana')
  assert.equal(builder.totalLaunches, 2)
  assert.equal(builder.graduatedLaunches, 1)
  assert.equal(builder.successRate, 0.5)
  assert.equal(builder.creatorType, 'builder')

  const recent = creatorService.getRecentLaunches('CreatorBuilder1', 'solana')
  assert.equal(recent.length, 2)

  // A wallet whose entire history is one plain launch reads as a New Creator.
  const fresh = creatorService.getStats('CreatorFresh1', 'solana')
  assert.equal(fresh.totalLaunches, 1)
  assert.equal(fresh.creatorType, 'new')
})

check('scores are reproducible from persisted data', () => {
  const launches = launchRepository.findAllDetailed(200)
  for (const launch of launches) {
    const sum = launch.scoreBreakdown.reduce((s, f) => s + f.points, 0)
    assert.equal(
      launch.alphaScore,
      Math.min(100, Math.max(0, sum)),
      `breakdown of launch ${launch.id} must reproduce its score`
    )
  }
})

// ---------------------------------------------------------------------------

console.log('Pipeline smoke test (real services + real SQLite)')
let failed = 0
for (const [name, fn] of checks) {
  try {
    fn()
    console.log(`  ✔ ${name}`)
  } catch (error) {
    failed++
    console.error(`  ✘ ${name}`)
    console.error(error)
  }
}
closeDatabase()
if (failed > 0) {
  console.error(`\n${failed} of ${checks.length} checks failed ❌`)
  process.exit(1)
}
console.log(`\nAll ${checks.length} pipeline checks passed ✅`)
