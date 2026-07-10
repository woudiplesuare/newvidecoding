import { createHash } from 'node:crypto'
import { PublicKey } from '@solana/web3.js'

/**
 * Pump.fun bonding-curve program on Solana mainnet. Every new Pump.fun token is
 * created by an instruction to this program.
 */
export const PUMP_FUN_PROGRAM_ID = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'

/**
 * Anchor event discriminator for the program's `CreateEvent`, computed as
 * `sha256("event:CreateEvent")[0..8]`. Anchor emits events via `sol_log_data`,
 * which the validator surfaces as a `Program data: <base64>` log line whose
 * payload is `[8-byte discriminator][borsh(struct)]`.
 */
export const CREATE_EVENT_DISCRIMINATOR = createHash('sha256')
  .update('event:CreateEvent')
  .digest()
  .subarray(0, 8)

const PROGRAM_DATA_PREFIX = 'Program data: '

/** A decoded Pump.fun token creation. */
export interface PumpFunCreate {
  /** Mint address of the newly created SPL token. */
  mint: string
  name: string
  symbol: string
  /** Off-chain metadata URI (JSON). */
  uri: string
  /** Wallet that created the token (the developer/deployer). */
  creator: string
}

/**
 * Minimal sequential Borsh reader for the fields we need. Borsh encodes a
 * `string` as a u32 little-endian length followed by its UTF-8 bytes, and a
 * `publicKey` as 32 raw bytes.
 */
class BorshReader {
  private offset = 0

  constructor(private readonly buf: Buffer) {}

  string(): string {
    const len = this.buf.readUInt32LE(this.offset)
    this.offset += 4
    const value = this.buf.subarray(this.offset, this.offset + len).toString('utf8')
    this.offset += len
    return value
  }

  pubkey(): string {
    const bytes = this.buf.subarray(this.offset, this.offset + 32)
    this.offset += 32
    return new PublicKey(bytes).toBase58()
  }
}

/**
 * Decode a Pump.fun `CreateEvent` from a transaction's log lines.
 *
 * A creation transaction may also emit other events (e.g. an initial developer
 * buy produces a `TradeEvent`), so we identify the create purely by its 8-byte
 * discriminator rather than by log ordering. The `CreateEvent` struct starts
 * with `name, symbol, uri, mint, bondingCurve, user` — exactly the fields we
 * need — so we read those and ignore any trailing fields, which vary by program
 * version. Returns `null` when no `CreateEvent` is present.
 */
export function decodePumpFunCreate(logLines: string[]): PumpFunCreate | null {
  for (const line of logLines) {
    if (!line.startsWith(PROGRAM_DATA_PREFIX)) continue

    const buf = Buffer.from(line.slice(PROGRAM_DATA_PREFIX.length), 'base64')
    if (buf.length < 8 || !buf.subarray(0, 8).equals(CREATE_EVENT_DISCRIMINATOR)) continue

    try {
      const reader = new BorshReader(buf.subarray(8))
      const name = reader.string()
      const symbol = reader.string()
      const uri = reader.string()
      const mint = reader.pubkey()
      reader.pubkey() // bondingCurve — not needed
      const creator = reader.pubkey() // user / developer wallet
      if (!mint || (!name && !symbol)) continue
      return { mint, name: name.trim(), symbol: symbol.trim(), uri, creator }
    } catch {
      // Truncated or malformed event payload — skip and keep scanning.
      continue
    }
  }
  return null
}
