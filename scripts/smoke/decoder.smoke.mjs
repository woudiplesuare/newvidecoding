/**
 * Offline smoke test for the Pump.fun Create-instruction decoder.
 *
 * Builds spec-exact Anchor `CreateEvent` payloads (borsh layout from the
 * published Pump.fun IDL, discriminator = sha256("event:CreateEvent")[0..8])
 * and asserts the production decoder recovers every field, ignores trade
 * events, and never throws on malformed data.
 *
 * Run: npm run smoke
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Keypair } from '@solana/web3.js'
import { loadDecoder } from './lib.mjs'

const { decodeCreateEventsFromLogs, decodeCreateEventData, looksLikeCreateTransaction } =
  await loadDecoder()

// ---------------------------------------------------------------------------
// Borsh serialisation helpers (mirror the on-chain event layout)
// ---------------------------------------------------------------------------
const discriminator = (name) =>
  createHash('sha256').update(`event:${name}`).digest().subarray(0, 8)

const str = (s) => {
  const bytes = Buffer.from(s, 'utf8')
  const len = Buffer.alloc(4)
  len.writeUInt32LE(bytes.length)
  return Buffer.concat([len, bytes])
}
const i64 = (n) => {
  const b = Buffer.alloc(8)
  b.writeBigInt64LE(BigInt(n))
  return b
}
const u64 = (n) => {
  const b = Buffer.alloc(8)
  b.writeBigUInt64LE(BigInt(n))
  return b
}

function buildCreateEvent({ name, symbol, uri, mint, bondingCurve, user, creator, timestamp }) {
  const parts = [
    discriminator('CreateEvent'),
    str(name),
    str(symbol),
    str(uri),
    mint.publicKey.toBuffer(),
    bondingCurve.publicKey.toBuffer(),
    user.publicKey.toBuffer()
  ]
  if (creator) parts.push(creator.publicKey.toBuffer())
  if (timestamp != null) {
    parts.push(i64(timestamp), u64(1_073_000_000_000_000n), u64(30_000_000_000n), u64(793_100_000_000_000n), u64(1_000_000_000_000_000n))
  }
  return Buffer.concat(parts)
}

/** Wrap event payloads in a realistic Pump.fun create-transaction log trace. */
function txLogs(...eventBuffers) {
  return [
    'Program ComputeBudget111111111111111111111111111111 invoke [1]',
    'Program ComputeBudget111111111111111111111111111111 success',
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P invoke [1]',
    'Program log: Instruction: Create',
    'Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [2]',
    'Program log: Instruction: InitializeMint2',
    'Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA success',
    ...eventBuffers.map((buf) => `Program data: ${buf.toString('base64')}`),
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P success'
  ]
}

let passed = 0
const check = (label, fn) => {
  fn()
  passed++
  console.log(`  ✔ ${label}`)
}

console.log('Pump.fun decoder smoke test')

const mint = Keypair.generate()
const bondingCurve = Keypair.generate()
const user = Keypair.generate()
const creator = Keypair.generate()
const nowSec = Math.floor(Date.now() / 1000)

check('decodes a current-layout CreateEvent (with creator + timestamp)', () => {
  const buf = buildCreateEvent({
    name: 'Real Test Token',
    symbol: 'REAL',
    uri: 'https://ipfs.io/ipfs/QmTest',
    mint,
    bondingCurve,
    user,
    creator,
    timestamp: nowSec
  })
  const events = decodeCreateEventsFromLogs(txLogs(buf))
  assert.equal(events.length, 1)
  const e = events[0]
  assert.equal(e.name, 'Real Test Token')
  assert.equal(e.symbol, 'REAL')
  assert.equal(e.uri, 'https://ipfs.io/ipfs/QmTest')
  assert.equal(e.mint, mint.publicKey.toBase58())
  assert.equal(e.bondingCurve, bondingCurve.publicKey.toBase58())
  assert.equal(e.creator, creator.publicKey.toBase58())
  assert.equal(e.timestamp, nowSec * 1000)
})

check('decodes a legacy-layout CreateEvent (name/symbol/uri/mint/curve/user only)', () => {
  const buf = buildCreateEvent({
    name: 'Legacy',
    symbol: 'OLD',
    uri: 'https://example.com/meta.json',
    mint,
    bondingCurve,
    user
  })
  const events = decodeCreateEventsFromLogs(txLogs(buf))
  assert.equal(events.length, 1)
  assert.equal(events[0].creator, user.publicKey.toBase58())
  assert.ok(Math.abs(events[0].timestamp - Date.now()) < 5_000)
})

check('handles unicode + empty metadata strings', () => {
  const buf = buildCreateEvent({
    name: '🐸 ペペ coin',
    symbol: 'ペペ',
    uri: '',
    mint,
    bondingCurve,
    user,
    creator,
    timestamp: nowSec
  })
  const [e] = decodeCreateEventsFromLogs(txLogs(buf))
  assert.equal(e.name, '🐸 ペペ coin')
  assert.equal(e.symbol, 'ペペ')
  assert.equal(e.uri, '')
})

check('ignores TradeEvent payloads in the same transaction', () => {
  const trade = Buffer.concat([discriminator('TradeEvent'), Buffer.alloc(128, 7)])
  const create = buildCreateEvent({
    name: 'X',
    symbol: 'X',
    uri: 'u',
    mint,
    bondingCurve,
    user,
    creator,
    timestamp: nowSec
  })
  const events = decodeCreateEventsFromLogs(txLogs(create, trade))
  assert.equal(events.length, 1)
  assert.equal(events[0].symbol, 'X')
})

check('returns nothing for buy/sell transactions (no Create instruction)', () => {
  const logs = [
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P invoke [1]',
    'Program log: Instruction: Buy',
    `Program data: ${Buffer.concat([discriminator('TradeEvent'), Buffer.alloc(64)]).toString('base64')}`,
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P success'
  ]
  assert.equal(looksLikeCreateTransaction(logs), false)
  assert.deepEqual(decodeCreateEventsFromLogs(logs), [])
})

check('never throws on truncated or garbage payloads', () => {
  const truncated = buildCreateEvent({
    name: 'T',
    symbol: 'T',
    uri: 'u',
    mint,
    bondingCurve,
    user
  }).subarray(0, 30)
  assert.equal(decodeCreateEventData(truncated), null)
  assert.equal(decodeCreateEventData(Buffer.alloc(0)), null)
  assert.equal(decodeCreateEventData(Buffer.alloc(200, 0xff)), null)
  const logs = txLogs(truncated)
  logs.push('Program data: %%%not-base64%%%')
  assert.deepEqual(decodeCreateEventsFromLogs(logs), [])
})

console.log(`\nAll ${passed} decoder checks passed ✅`)
