import type { Chain } from '../constants'

/** Lifecycle status of a token launch. */
export const LAUNCH_STATUSES = ['detected', 'live', 'graduated', 'rugged', 'dead'] as const
export type LaunchStatus = (typeof LAUNCH_STATUSES)[number]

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

/**
 * Aggregated view of a creator wallet discovered from detected launches.
 * Powers the "Discovered creators" panel on the Developers page — every row is
 * derived from real launches recorded by the monitoring pipeline.
 */
export interface CreatorSummary {
  address: string
  chain: Chain
  /** Number of launches recorded for this creator. */
  launchCount: number
  firstSeenAt: number
  lastSeenAt: number
  /** Symbol of this creator's most recent launch. */
  lastSymbol: string | null
  /** Populated when the wallet is already tracked as a developer. */
  developerId: number | null
  developerName: string | null
}
