/**
 * Offline smoke test for the deterministic launch-score model and the
 * bonding-curve decoder — the two pure modules behind the trading terminal.
 *
 * Asserts:
 *  - scores are deterministic (same history → same score/breakdown)
 *  - the breakdown always sums to the (unclamped) score
 *  - known histories map to the expected verdicts and creator types
 *  - the bonding-curve decoder recovers spec-exact account bytes and rejects
 *    foreign accounts
 *
 * Run: npm run smoke
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadCurveDecoder, loadScoreModel } from './lib.mjs'

const { computeLaunchScore, decideVerdict, classifyCreator, migrationBaseScore, migrationRate } =
  await loadScoreModel()
const { decodeBondingCurveAccount, computeCurveMarket } = await loadCurveDecoder()

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = 1_750_000_000_000

const history = (overrides = {}) => ({
  totalLaunches: 0,
  launches24h: 0,
  launches7d: 0,
  graduatedLaunches: 0,
  ruggedLaunches: 0,
  firstSeenAt: null,
  lastSeenAt: null,
  now: NOW,
  ...overrides
})

const checks = []
const check = (name, fn) => checks.push([name, fn])

// ---------------------------------------------------------------------------
// Score model
// ---------------------------------------------------------------------------

check('first-time creator scores the neutral baseline with an explanation', () => {
  const { score, breakdown } = computeLaunchScore(history())
  assert.equal(score, 50)
  assert.ok(breakdown.some((f) => f.label.includes('First observed launch')))
})

check('scores are deterministic and the breakdown sums to the score', () => {
  const h = history({
    totalLaunches: 5,
    launches24h: 1,
    launches7d: 3,
    graduatedLaunches: 1,
    firstSeenAt: NOW - 45 * DAY,
    lastSeenAt: NOW - 2 * DAY
  })
  const a = computeLaunchScore(h)
  const b = computeLaunchScore(h)
  assert.deepEqual(a, b)
  const sum = a.breakdown.reduce((s, f) => s + f.points, 0)
  assert.equal(a.score, Math.min(100, Math.max(0, sum)))
})

check('proven migrator is scored by the migration formula', () => {
  const { score, breakdown } = computeLaunchScore(
    history({
      totalLaunches: 4,
      launches24h: 0,
      launches7d: 1,
      graduatedLaunches: 2,
      firstSeenAt: NOW - 90 * DAY,
      lastSeenAt: NOW - 3 * DAY
    })
  )
  // Migration rate 50% → base 70 (60 + (0.5 − 0.3) × 50); clean history adds nothing.
  assert.equal(score, 70)
  const migration = breakdown.find((f) => f.label.includes('Migration rate 50%'))
  assert.ok(migration, 'breakdown must itemise the migration rate')
  assert.equal(migration.points, 20)
  assert.ok(migration.label.includes('2 of 4 launches graduated'))
})

check('migration base score follows the documented curve', () => {
  assert.equal(migrationBaseScore(0.3), 60)
  assert.equal(migrationBaseScore(0.4), 65)
  assert.equal(migrationBaseScore(0.5), 70)
  assert.equal(migrationBaseScore(0.6), 75)
  assert.equal(migrationBaseScore(0.7), 80)
  assert.equal(migrationBaseScore(0.8), 90)
  assert.equal(migrationBaseScore(0.9), 100)
  assert.equal(migrationBaseScore(1), 100)
  assert.equal(migrationRate(history({ totalLaunches: 4, graduatedLaunches: 1 })), 0.25)
  assert.equal(migrationRate(history()), null)
})

check('GOOD score examples: 30% starts at 60 and rises smoothly with the rate', () => {
  const at = (graduated, total) =>
    computeLaunchScore(
      history({
        totalLaunches: total,
        graduatedLaunches: graduated,
        launches7d: 1,
        firstSeenAt: NOW - 30 * DAY,
        lastSeenAt: NOW - 3 * DAY
      })
    ).score
  assert.equal(at(3, 10), 60) // 30%
  assert.equal(at(4, 10), 65) // 40%
  assert.equal(at(5, 10), 70) // 50%
  assert.equal(at(6, 10), 75) // 60%
  assert.equal(at(7, 10), 80) // 70%
  assert.equal(at(8, 10), 90) // 80%
  assert.equal(at(9, 10), 100) // 90%
})

check('GOOD breakdown itemises rate, graduations, rugs, age and frequency', () => {
  const { score, breakdown } = computeLaunchScore(
    history({
      totalLaunches: 10,
      launches24h: 1,
      launches7d: 2,
      graduatedLaunches: 4,
      ruggedLaunches: 1,
      firstSeenAt: NOW - 60 * DAY,
      lastSeenAt: NOW - 2 * DAY
    })
  )
  // 50 + 15 (40% migration → base 65) − 4 (1 rug) + 0 (frequency) + 0 (age)
  assert.equal(score, 61)
  assert.ok(breakdown.some((f) => f.label.includes('Migration rate 40%')))
  assert.ok(breakdown.some((f) => f.label.includes('4 of 10 launches graduated')))
  assert.ok(breakdown.some((f) => f.label.includes('1 known rug')))
  assert.ok(breakdown.some((f) => f.label.includes('first seen')))
  assert.ok(breakdown.some((f) => f.label.includes('24h')))
  const sum = breakdown.reduce((s, f) => s + f.points, 0)
  assert.equal(score, Math.min(100, Math.max(0, sum)))
})

check('launch farm scores near zero', () => {
  const { score } = computeLaunchScore(
    history({
      totalLaunches: 40,
      launches24h: 15,
      launches7d: 40,
      firstSeenAt: NOW - 2 * DAY,
      lastSeenAt: NOW - 4 * MINUTE
    })
  )
  // 50 - 30 (farm pace) - 10 (7d volume) - 15 (4m gap) - 10 (no graduations at 40)
  assert.equal(score, 0)
})

check('rug history is penalised and itemised', () => {
  const { score, breakdown } = computeLaunchScore(
    history({
      totalLaunches: 3,
      ruggedLaunches: 1,
      launches24h: 0,
      firstSeenAt: NOW - 10 * DAY,
      lastSeenAt: NOW - 5 * DAY
    })
  )
  // 50 - 20 (rug) + 10 (quiet 24h) + 5 (spacing) + 5 (age 10d)
  assert.equal(score, 50)
  const rug = breakdown.find((f) => f.label.includes('rug'))
  assert.equal(rug.points, -20)
})

// ---------------------------------------------------------------------------
// Verdicts
// ---------------------------------------------------------------------------

check('first launch → WATCH with the fact stated', () => {
  const h = history()
  const { verdict, reasons } = decideVerdict(h, computeLaunchScore(h).score)
  assert.equal(verdict, 'watch')
  assert.ok(reasons.some((r) => r.includes('First observed launch')))
})

check('farm behaviour → HIGH RISK', () => {
  const h = history({ totalLaunches: 30, launches24h: 12, launches7d: 30 })
  const { verdict } = decideVerdict(h, computeLaunchScore(h).score)
  assert.equal(verdict, 'high_risk')
})

check('serial deployer with no graduations → IGNORE', () => {
  const h = history({
    totalLaunches: 9,
    launches24h: 7,
    launches7d: 9,
    graduatedLaunches: 0,
    firstSeenAt: NOW - 40 * DAY,
    lastSeenAt: NOW - 2 * HOUR
  })
  const { verdict, reasons } = decideVerdict(h, computeLaunchScore(h).score)
  assert.equal(verdict, 'ignore')
  assert.ok(reasons.some((r) => r.includes('Serial deployer')))
})

check('migration rate ≥30% → GOOD, with every fact stated', () => {
  const h = history({
    totalLaunches: 3,
    launches24h: 0,
    launches7d: 1,
    graduatedLaunches: 1,
    firstSeenAt: NOW - 60 * DAY,
    lastSeenAt: NOW - 5 * DAY
  })
  const { verdict, reasons } = decideVerdict(h, computeLaunchScore(h).score)
  assert.equal(verdict, 'good')
  assert.ok(reasons.some((r) => r.includes('Migration rate 33.3%')))
  assert.ok(reasons.some((r) => r.includes('1 of 3 launches graduated')))
  assert.ok(reasons.some((r) => r.toLowerCase().includes('rug')))
  assert.ok(reasons.some((r) => r.includes('24h')))
  assert.ok(reasons.some((r) => r.includes('first seen')))
})

check('migration rate below 30% is never GOOD', () => {
  // A clean, calm, aged creator — but only 1 of 4 launches graduated (25%).
  const h = history({
    totalLaunches: 4,
    launches24h: 0,
    launches7d: 1,
    graduatedLaunches: 1,
    firstSeenAt: NOW - 90 * DAY,
    lastSeenAt: NOW - 5 * DAY
  })
  const { verdict } = decideVerdict(h, computeLaunchScore(h).score)
  assert.notEqual(verdict, 'good')
  assert.equal(verdict, 'watch')
})

// ---------------------------------------------------------------------------
// Creator classification
// ---------------------------------------------------------------------------

check('creator types follow the documented rules', () => {
  assert.equal(classifyCreator(history()), 'new')
  assert.equal(classifyCreator(history({ totalLaunches: 12, launches24h: 11 })), 'farm')
  assert.equal(classifyCreator(history({ totalLaunches: 3, ruggedLaunches: 1 })), 'high_risk')
  assert.equal(classifyCreator(history({ totalLaunches: 6, launches24h: 5 })), 'serial')
  assert.equal(
    classifyCreator(history({ totalLaunches: 4, graduatedLaunches: 1, launches24h: 1 })),
    'builder'
  )
  assert.equal(classifyCreator(history({ totalLaunches: 2 })), 'occasional')
  // A grinder with ≥10 daily launches but a real graduation is serial, not farm.
  assert.equal(
    classifyCreator(history({ totalLaunches: 30, launches24h: 11, graduatedLaunches: 1 })),
    'serial'
  )
})

// ---------------------------------------------------------------------------
// Bonding-curve decoder
// ---------------------------------------------------------------------------

const u64 = (n) => {
  const b = Buffer.alloc(8)
  b.writeBigUInt64LE(BigInt(n))
  return b
}

function buildCurveAccount({
  virtualToken,
  virtualSol,
  realToken,
  realSol,
  totalSupply,
  complete
}) {
  return Buffer.concat([
    createHash('sha256').update('account:BondingCurve').digest().subarray(0, 8),
    u64(virtualToken),
    u64(virtualSol),
    u64(realToken),
    u64(realSol),
    u64(totalSupply),
    Buffer.from([complete ? 1 : 0])
  ])
}

check('decodes a fresh bonding curve (nothing sold)', () => {
  const buf = buildCurveAccount({
    virtualToken: 1_073_000_000_000_000n,
    virtualSol: 30_000_000_000n,
    realToken: 793_100_000_000_000n,
    realSol: 0n,
    totalSupply: 1_000_000_000_000_000n,
    complete: false
  })
  const state = decodeBondingCurveAccount(buf)
  assert.ok(state)
  const market = computeCurveMarket(state)
  assert.equal(market.solRaised, 0)
  assert.equal(market.curveProgress, 0)
  assert.equal(market.tokenSupply, 1_000_000_000)
  // mcap = (30 SOL / 1.073B tokens) × 1B tokens ≈ 27.96 SOL
  assert.ok(Math.abs(market.marketCapSol - 27.96) < 0.01)
  assert.equal(market.complete, false)
})

check('decodes a half-sold curve and a completed curve', () => {
  const half = computeCurveMarket(
    decodeBondingCurveAccount(
      buildCurveAccount({
        virtualToken: 500_000_000_000_000n,
        virtualSol: 64_380_000_000n,
        realToken: 396_550_000_000_000n,
        realSol: 34_380_000_000n,
        totalSupply: 1_000_000_000_000_000n,
        complete: false
      })
    )
  )
  assert.ok(Math.abs(half.curveProgress - 0.5) < 0.001)
  assert.ok(Math.abs(half.solRaised - 34.38) < 0.001)

  const done = computeCurveMarket(
    decodeBondingCurveAccount(
      buildCurveAccount({
        virtualToken: 279_900_000_000_000n,
        virtualSol: 115_005_359_056n,
        realToken: 0n,
        realSol: 85_005_359_056n,
        totalSupply: 1_000_000_000_000_000n,
        complete: true
      })
    )
  )
  assert.equal(done.curveProgress, 1)
  assert.equal(done.complete, true)
})

check('rejects foreign accounts and truncated buffers', () => {
  assert.equal(decodeBondingCurveAccount(Buffer.alloc(0)), null)
  assert.equal(decodeBondingCurveAccount(Buffer.alloc(48)), null)
  const wrong = Buffer.concat([Buffer.alloc(8, 0xab), Buffer.alloc(41)])
  assert.equal(decodeBondingCurveAccount(wrong), null)
})

// ---------------------------------------------------------------------------

console.log('Score model + bonding-curve smoke test')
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
if (failed > 0) {
  console.error(`\n${failed} of ${checks.length} checks failed ❌`)
  process.exit(1)
}
console.log(`\nAll ${checks.length} score/curve checks passed ✅`)
