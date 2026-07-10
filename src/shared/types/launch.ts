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
  status: LaunchStatus
  /** Wallet that created the token on-chain (the developer/deployer). */
  creatorAddress: string | null
  /** Transaction signature of the on-chain creation. */
  signature: string | null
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
  status?: LaunchStatus
  creatorAddress?: string | null
  signature?: string | null
  marketCapUsd?: number | null
  liquidityUsd?: number | null
  alphaScore?: number
  launchedAt?: number | null
}
