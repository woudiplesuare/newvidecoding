import { PublicKey } from '@solana/web3.js'

/**
 * Decoding of Pump.fun `Create` instructions from transaction log messages.
 *
 * Every Pump.fun token launch invokes the Pump.fun bonding-curve program's
 * `create` instruction, which emits an Anchor `CreateEvent` through the
 * program's event authority. Anchor events surface in transaction logs as
 * `Program data: <base64>` lines whose payload is:
 *
 *   [8-byte event discriminator][borsh-serialised event fields]
 *
 * The `CreateEvent` layout (from the published Pump.fun IDL):
 *
 *   name: string            — u32 length prefix + utf8 bytes
 *   symbol: string
 *   uri: string             — off-chain metadata URI
 *   mint: pubkey            — 32 bytes, the new token's mint address
 *   bonding_curve: pubkey   — 32 bytes
 *   user: pubkey            — 32 bytes, wallet that sent the create tx
 *   (newer program versions append more fields — creator, timestamp,
 *    virtual reserves… — which we read opportunistically)
 *
 * This module is intentionally pure (logs in → events out) so it can be
 * exercised in isolation by the smoke tests without any RPC connectivity.
 */

/** The Pump.fun bonding-curve program (mainnet-beta). */
export const PUMP_FUN_PROGRAM_ID = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'

/** First 8 bytes of sha256("event:CreateEvent") — the Anchor event discriminator. */
const CREATE_EVENT_DISCRIMINATOR = Buffer.from([27, 114, 169, 77, 222, 235, 99, 118])

const PROGRAM_DATA_PREFIX = 'Program data: '
const CREATE_INSTRUCTION_LOG = 'Program log: Instruction: Create'

/** A decoded Pump.fun token creation. */
export interface PumpFunCreateEvent {
  /** New token mint address (base58). */
  mint: string
  name: string
  symbol: string
  /** Off-chain metadata URI. */
  uri: string
  /** Bonding-curve account for the token. */
  bondingCurve: string
  /** Wallet that submitted the create transaction. */
  creator: string
  /** Block timestamp of the event in epoch ms (falls back to now when absent). */
  timestamp: number
}

/** Tiny borsh-style reader over a Buffer. Throws RangeError past the end. */
class BufferReader {
  private offset = 0
  constructor(private readonly buf: Buffer) {}

  get remaining(): number {
    return this.buf.length - this.offset
  }

  string(): string {
    const len = this.u32()
    if (len > this.remaining) throw new RangeError('string overruns buffer')
    const out = this.buf.toString('utf8', this.offset, this.offset + len)
    this.offset += len
    return out
  }

  u32(): number {
    if (this.remaining < 4) throw new RangeError('u32 overruns buffer')
    const v = this.buf.readUInt32LE(this.offset)
    this.offset += 4
    return v
  }

  i64(): bigint {
    if (this.remaining < 8) throw new RangeError('i64 overruns buffer')
    const v = this.buf.readBigInt64LE(this.offset)
    this.offset += 8
    return v
  }

  pubkey(): string {
    if (this.remaining < 32) throw new RangeError('pubkey overruns buffer')
    const key = new PublicKey(this.buf.subarray(this.offset, this.offset + 32))
    this.offset += 32
    return key.toBase58()
  }
}

/**
 * Cheap pre-filter: does this transaction's log output even contain a Pump.fun
 * `create` instruction? Used to skip the (vastly more numerous) buy/sell
 * transactions before attempting any base64/borsh work.
 */
export function looksLikeCreateTransaction(logs: string[]): boolean {
  return logs.some((line) => line.startsWith(CREATE_INSTRUCTION_LOG))
}

/** Decode a single Anchor event payload if it is a `CreateEvent`. */
export function decodeCreateEventData(data: Buffer): PumpFunCreateEvent | null {
  if (data.length < 8 || !data.subarray(0, 8).equals(CREATE_EVENT_DISCRIMINATOR)) {
    return null
  }
  try {
    const reader = new BufferReader(data.subarray(8))
    const name = reader.string()
    const symbol = reader.string()
    const uri = reader.string()
    const mint = reader.pubkey()
    const bondingCurve = reader.pubkey()
    const user = reader.pubkey()

    // Newer program versions append `creator: pubkey` and `timestamp: i64`.
    // Read them opportunistically; older payloads simply end here.
    let creator = user
    let timestamp = Date.now()
    if (reader.remaining >= 32) {
      creator = reader.pubkey()
    }
    if (reader.remaining >= 8) {
      const seconds = reader.i64()
      // Sanity window: 2020-01-01 .. 2100-01-01 (in seconds).
      if (seconds > 1_577_836_800n && seconds < 4_102_444_800n) {
        timestamp = Number(seconds) * 1000
      }
    }

    return { mint, name, symbol, uri, bondingCurve, creator, timestamp }
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

/**
 * Extract every Pump.fun `CreateEvent` from a transaction's log messages.
 * A create transaction usually also contains a `TradeEvent` (the dev's initial
 * buy); non-matching event payloads are ignored via the discriminator check.
 */
export function decodeCreateEventsFromLogs(logs: string[]): PumpFunCreateEvent[] {
  if (!looksLikeCreateTransaction(logs)) return []

  const events: PumpFunCreateEvent[] = []
  for (const line of logs) {
    if (!line.startsWith(PROGRAM_DATA_PREFIX)) continue
    let data: Buffer
    try {
      data = Buffer.from(line.slice(PROGRAM_DATA_PREFIX.length), 'base64')
    } catch {
      continue
    }
    const event = decodeCreateEventData(data)
    if (event) events.push(event)
  }
  return events
}
