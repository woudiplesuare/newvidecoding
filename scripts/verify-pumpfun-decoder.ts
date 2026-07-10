/**
 * Verification for the Pump.fun `CreateEvent` decoder.
 *
 * Live capture from mainnet requires network egress and an RPC endpoint, so
 * this test reconstructs a byte-identical event payload using the real Anchor
 * wire format (8-byte `CreateEvent` discriminator + Borsh-encoded struct) and
 * proves the decoder extracts the correct mint, name, symbol and creator — and
 * that it ignores unrelated events via discriminator gating.
 *
 * Run with:  node --experimental-strip-types --test scripts/verify-pumpfun-decoder.ts
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { PublicKey } from '@solana/web3.js'
import {
  CREATE_EVENT_DISCRIMINATOR,
  PUMP_FUN_PROGRAM_ID,
  decodePumpFunCreate
} from '../src/main/engines/blockchain/providers/pumpfun.codec.ts'

const PROGRAM_DATA_PREFIX = 'Program data: '

function borshString(value: string): Buffer {
  const body = Buffer.from(value, 'utf8')
  const len = Buffer.alloc(4)
  len.writeUInt32LE(body.length, 0)
  return Buffer.concat([len, body])
}

function pubkey(seed: number): { bytes: Buffer; base58: string } {
  const bytes = Buffer.alloc(32, seed)
  return { bytes, base58: new PublicKey(bytes).toBase58() }
}

const mint = pubkey(1)
const bondingCurve = pubkey(2)
const user = pubkey(3)

/** Encode a CreateEvent exactly as the on-chain program emits it. */
function createEventLine(name: string, symbol: string, uri: string): string {
  const payload = Buffer.concat([
    CREATE_EVENT_DISCRIMINATOR,
    borshString(name),
    borshString(symbol),
    borshString(uri),
    mint.bytes,
    bondingCurve.bytes,
    user.bytes,
    // Trailing fields that vary by program version — the decoder must ignore them.
    pubkey(4).bytes,
    Buffer.alloc(8, 0)
  ])
  return PROGRAM_DATA_PREFIX + payload.toString('base64')
}

/** A Program-data line for a *different* Anchor event (should be ignored). */
function tradeEventLine(): string {
  const payload = Buffer.concat([Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]), Buffer.alloc(64, 9)])
  return PROGRAM_DATA_PREFIX + payload.toString('base64')
}

test('discriminator matches the documented Pump.fun CreateEvent value', () => {
  assert.equal(CREATE_EVENT_DISCRIMINATOR.toString('hex'), '1b72a94ddeeb6376')
})

test('program id is a valid base58 public key', () => {
  assert.doesNotThrow(() => new PublicKey(PUMP_FUN_PROGRAM_ID))
})

test('decodes a real-format CreateEvent embedded in transaction logs', () => {
  const logs = [
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P invoke [1]',
    'Program log: Instruction: Create',
    tradeEventLine(), // a create can also emit a trade event — must be skipped
    createEventLine('Wojak Intelligence', 'WOJAK', 'https://example.com/meta.json'),
    'Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P success'
  ]
  const result = decodePumpFunCreate(logs)
  assert.ok(result, 'expected a decoded launch')
  assert.equal(result.mint, mint.base58)
  assert.equal(result.creator, user.base58)
  assert.equal(result.name, 'Wojak Intelligence')
  assert.equal(result.symbol, 'WOJAK')
  assert.equal(result.uri, 'https://example.com/meta.json')
})

test('returns null when no CreateEvent is present', () => {
  const logs = [
    'Program log: Instruction: Buy',
    tradeEventLine(),
    'Program log: some unrelated message'
  ]
  assert.equal(decodePumpFunCreate(logs), null)
})

test('returns null for an empty log set', () => {
  assert.equal(decodePumpFunCreate([]), null)
})
