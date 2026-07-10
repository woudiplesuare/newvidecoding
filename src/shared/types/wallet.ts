import type { Chain } from '../constants'

/**
 * A wallet address. Wallets are linked to a developer once the (future) wallet
 * clustering / identity engine associates them. During the foundation phase the
 * table exists and is fully wired, but clustering itself is stubbed.
 */
export interface Wallet {
  id: number
  developerId: number | null
  address: string
  chain: Chain
  label: string | null
  /** Confidence (0-1) that this wallet belongs to the linked developer. */
  clusterConfidence: number
  /** Whether this is the funding source / primary wallet of a cluster. */
  isPrimary: boolean
  firstSeenAt: number | null
  lastSeenAt: number | null
  createdAt: number
  updatedAt: number
}

export interface CreateWalletInput {
  developerId?: number | null
  address: string
  chain: Chain
  label?: string | null
  clusterConfidence?: number
  isPrimary?: boolean
}

export interface UpdateWalletInput {
  developerId?: number | null
  label?: string | null
  clusterConfidence?: number
  isPrimary?: boolean
  lastSeenAt?: number | null
}
