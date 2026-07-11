import { createHash } from 'node:crypto'

/**
 * Decoding of Pump.fun `BondingCurve` account state.
 *
 * Every Pump.fun token trades against a bonding-curve account owned by the
 * Pump.fun program. Its Anchor layout (from the published IDL) is:
 *
 *   [8-byte account discriminator = sha256("account:BondingCurve")[0..8]]
 *   virtual_token_reserves: u64
 *   virtual_sol_reserves:   u64
 *   real_token_reserves:    u64
 *   real_sol_reserves:      u64
 *   token_total_supply:     u64
 *   complete:               bool   — true once the curve graduated
 *   (newer program versions append `creator: pubkey`)
 *
 * All figures derived here come straight from these on-chain fields — nothing
 * is estimated. This module is pure (bytes in → numbers out) so the smoke
 * tests can exercise it offline.
 */

/** Anchor account discriminator, derived (not hardcoded) from the account name. */
const BONDING_CURVE_DISCRIMINATOR = createHash('sha256')
  .update('account:BondingCurve')
  .digest()
  .subarray(0, 8)

const LAMPORTS_PER_SOL = 1_000_000_000n
/** Pump.fun tokens use 6 decimals. */
const TOKEN_DECIMALS_FACTOR = 1_000_000n

/**
 * Tokens initially available for sale on every Pump.fun bonding curve
 * (793.1M tokens, 6 decimals) — the `initial_real_token_reserves` value of the
 * program's on-chain Global config account. Used only as the denominator of
 * the curve-progress ratio; verifiable on-chain.
 */
const INITIAL_REAL_TOKEN_RESERVES = 793_100_000_000_000n

/** Raw on-chain bonding curve fields. */
export interface BondingCurveState {
  virtualTokenReserves: bigint
  virtualSolReserves: bigint
  realTokenReserves: bigint
  realSolReserves: bigint
  tokenTotalSupply: bigint
  complete: boolean
}

/** Human-unit market figures computed deterministically from curve state. */
export interface BondingCurveMarket {
  /** Real SOL held by the curve. */
  solRaised: number
  /** Fraction of the initial sale allocation already sold (0..1). */
  curveProgress: number
  /** Total token supply in whole tokens. */
  tokenSupply: number
  /** Spot price (virtual reserves ratio) × total supply, in SOL. */
  marketCapSol: number | null
  /** True once the curve completed (token graduated). */
  complete: boolean
}

/** Decode a raw `BondingCurve` account. Returns null when it is not one. */
export function decodeBondingCurveAccount(data: Buffer): BondingCurveState | null {
  // 8 discriminator + 5×u64 + bool
  if (data.length < 8 + 5 * 8 + 1) return null
  if (!data.subarray(0, 8).equals(BONDING_CURVE_DISCRIMINATOR)) return null

  return {
    virtualTokenReserves: data.readBigUInt64LE(8),
    virtualSolReserves: data.readBigUInt64LE(16),
    realTokenReserves: data.readBigUInt64LE(24),
    realSolReserves: data.readBigUInt64LE(32),
    tokenTotalSupply: data.readBigUInt64LE(40),
    complete: data.readUInt8(48) !== 0
  }
}

/** Derive display-ready market figures from decoded curve state. */
export function computeCurveMarket(state: BondingCurveState): BondingCurveMarket {
  const solRaised = Number(state.realSolReserves) / Number(LAMPORTS_PER_SOL)
  const tokenSupply = Number(state.tokenTotalSupply) / Number(TOKEN_DECIMALS_FACTOR)

  // Progress: share of the initial sale allocation no longer in the curve.
  const sold = INITIAL_REAL_TOKEN_RESERVES - state.realTokenReserves
  const rawProgress = Number(sold) / Number(INITIAL_REAL_TOKEN_RESERVES)
  const curveProgress = state.complete ? 1 : Math.min(1, Math.max(0, rawProgress))

  // Spot price from virtual reserves; guard the (theoretical) zero divisor.
  let marketCapSol: number | null = null
  if (state.virtualTokenReserves > 0n) {
    const priceSolPerToken =
      Number(state.virtualSolReserves) /
      Number(LAMPORTS_PER_SOL) /
      (Number(state.virtualTokenReserves) / Number(TOKEN_DECIMALS_FACTOR))
    marketCapSol = priceSolPerToken * tokenSupply
  }

  return { solRaised, curveProgress, tokenSupply, marketCapSol, complete: state.complete }
}
