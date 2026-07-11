import type { Chain } from '../constants'

/** Lifecycle status of a token launch. */
export const LAUNCH_STATUSES = ['detected', 'live', 'graduated', 'rugged', 'dead'] as const
export type LaunchStatus = (typeof LAUNCH_STATUSES)[number]

/**
 * Aggregated history of a creator wallet, computed from the launches this app
 * has observed on-chain. Every field is derived from real persisted launch
 * rows — there are no estimated or placeholder values.
 */
export interface CreatorStats {
  /** Total launches observed from this wallet (includes the launch it is attached to). */
  launchCount: number
  /** Launches observed from this wallet in the last 60 minutes (block time). */
  launchesLastHour: number
  /** Launches observed from this wallet in the last 24 hours (block time). */
  launchesLast24h: number
  /** Block timestamp of the earliest launch observed from this wallet. */
  firstSeenAt: number
  /** Block timestamp of the most recent launch observed from this wallet. */
  lastSeenAt: number
  /** True when the wallet's launch frequency marks it as a serial token farm. */
  isSerial: boolean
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
  status: LaunchStatus
  /** Market cap in USD at time of last refresh. */
  marketCapUsd: number | null
  /** Liquidity in USD. */
  liquidityUsd: number | null
  /** Alpha score assigned to this specific launch. */
  alphaScore: number
  launchedAt: number | null
  detectedAt: number
  createdAt: number
  updatedAt: number
  /** Populated by list queries that join the owning developer. */
  developerName?: string | null
  /** Observed history of the creator wallet; null when the creator is unknown. */
  creatorStats?: CreatorStats | null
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
  status?: LaunchStatus
  marketCapUsd?: number | null
  liquidityUsd?: number | null
  alphaScore?: number
  launchedAt?: number | null
}
