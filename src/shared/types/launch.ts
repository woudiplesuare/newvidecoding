import type { Chain } from '../constants'

/** Lifecycle status of a token launch. */
export const LAUNCH_STATUSES = ['detected', 'live', 'graduated', 'rugged', 'dead'] as const
export type LaunchStatus = (typeof LAUNCH_STATUSES)[number]

/**
 * One measurable component of a launch score. The full breakdown is persisted
 * alongside the score so every number stays explainable and reproducible.
 */
export interface ScoreFactor {
  label: string
  points: number
}

/** Deterministic trading verdict for a launch. */
export const LAUNCH_VERDICTS = ['good', 'watch', 'ignore', 'high_risk'] as const
export type LaunchVerdict = (typeof LAUNCH_VERDICTS)[number]

export const LAUNCH_VERDICT_LABELS: Record<LaunchVerdict, string> = {
  good: 'GOOD',
  watch: 'WATCH',
  ignore: 'IGNORE',
  high_risk: 'HIGH RISK'
}

/**
 * On-chain bonding-curve market state for a launch. Every field is decoded
 * directly from the bonding-curve account — values are never estimated. All
 * amounts are denominated in SOL / whole tokens (UI units).
 */
export interface LaunchMarketData {
  /** Market cap in SOL: spot price (virtual reserves) × total supply. */
  marketCapSol: number | null
  /** Real SOL currently held by the bonding curve. */
  solRaised: number | null
  /** Fraction of the curve's initial token allocation that has been sold (0..1). */
  curveProgress: number | null
  /** Total token supply (whole tokens). */
  tokenSupply: number | null
  /** When the bonding-curve account was last fetched. */
  marketUpdatedAt: number | null
}

/**
 * A newly launched token detected on-chain. The monitoring engine will populate
 * this table in a future phase; for now it is fully modelled and seedable.
 */
export interface Launch {
  id: number
  developerId: number | null
  tokenAddress: string
  chain: Chain
  name: string
  symbol: string
  /** Wallet that created the token on-chain (Pump.fun creator). */
  creatorAddress: string | null
  /** Transaction signature of the create instruction. */
  signature: string | null
  /** Off-chain metadata URI, when available. */
  metadataUri: string | null
  /** Bonding-curve account address (Pump.fun), when known. */
  bondingCurveAddress: string | null
  status: LaunchStatus
  /** Market cap in USD at time of last refresh. */
  marketCapUsd: number | null
  /** Liquidity in USD. */
  liquidityUsd: number | null
  /** Deterministic launch score computed from creator history (0-100). */
  alphaScore: number
  /** The measurable factors the score was composed from (JSON-persisted). */
  scoreBreakdown: ScoreFactor[]
  /** Deterministic trading verdict derived from creator history. */
  verdict: LaunchVerdict | null
  /** Human-readable facts backing the verdict. */
  verdictReasons: string[]
  /** On-chain bonding-curve market state (null until first refresh). */
  marketCapSol: number | null
  solRaised: number | null
  curveProgress: number | null
  tokenSupply: number | null
  marketUpdatedAt: number | null
  launchedAt: number | null
  detectedAt: number
  createdAt: number
  updatedAt: number
  /** Populated by list queries that join the owning developer. */
  developerName?: string | null
}

export interface CreateLaunchInput {
  developerId?: number | null
  tokenAddress: string
  chain: Chain
  name: string
  symbol: string
  creatorAddress?: string | null
  signature?: string | null
  metadataUri?: string | null
  bondingCurveAddress?: string | null
  status?: LaunchStatus
  marketCapUsd?: number | null
  liquidityUsd?: number | null
  alphaScore?: number
  scoreBreakdown?: ScoreFactor[]
  verdict?: LaunchVerdict | null
  verdictReasons?: string[]
  launchedAt?: number | null
}
