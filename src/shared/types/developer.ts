import type { Chain, DeveloperTier } from '../constants'
import type { Tag } from './tag'

/**
 * A tracked crypto developer. The `alphaScore` is produced by the (currently
 * stubbed) Alpha Score engine and cached on the row for fast list rendering.
 */
export interface Developer {
  id: number
  /** Human friendly label, e.g. "Pump.fun Whale #1". */
  name: string
  /** Primary on-chain address associated with the developer. */
  primaryAddress: string
  chain: Chain
  tier: DeveloperTier
  alphaScore: number
  /** Whether the monitoring engine should watch this developer's activity. */
  monitoringEnabled: boolean
  notes: string | null
  /** Aggregated lifetime stats (denormalised for quick display). */
  launchCount: number
  successCount: number
  createdAt: number
  updatedAt: number
  /** Populated by the repository when requested. */
  tags: Tag[]
}

/** Payload for creating a developer. */
export interface CreateDeveloperInput {
  name: string
  primaryAddress: string
  chain: Chain
  tier?: DeveloperTier
  alphaScore?: number
  monitoringEnabled?: boolean
  notes?: string | null
  tagIds?: number[]
}

/** Payload for updating a developer; all fields optional. */
export interface UpdateDeveloperInput {
  name?: string
  primaryAddress?: string
  chain?: Chain
  tier?: DeveloperTier
  alphaScore?: number
  monitoringEnabled?: boolean
  notes?: string | null
  tagIds?: number[]
}

export type DeveloperSortField =
  | 'name'
  | 'alphaScore'
  | 'tier'
  | 'launchCount'
  | 'successCount'
  | 'createdAt'
  | 'updatedAt'

export type SortDirection = 'asc' | 'desc'

/** Query options for listing developers (search, sort, filter). */
export interface DeveloperQuery {
  search?: string
  chain?: Chain | 'all'
  tier?: DeveloperTier | 'all'
  monitoringEnabled?: boolean | 'all'
  tagId?: number | 'all'
  sortField?: DeveloperSortField
  sortDirection?: SortDirection
}
