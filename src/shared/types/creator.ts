import type { Chain } from '../constants'

/**
 * Behavioural classification of a creator wallet, derived exclusively from the
 * launches we have observed and stored. See `classifyCreator` in the score
 * model for the exact, deterministic rules.
 */
export const CREATOR_TYPES = [
  'new',
  'occasional',
  'builder',
  'serial',
  'farm',
  'high_risk'
] as const
export type CreatorType = (typeof CREATOR_TYPES)[number]

export const CREATOR_TYPE_LABELS: Record<CreatorType, string> = {
  new: 'New Creator',
  occasional: 'Occasional',
  builder: 'Builder',
  serial: 'Serial Launcher',
  farm: 'Farm',
  high_risk: 'High Risk'
}

/**
 * Everything we can measure about a creator wallet from our own launch
 * history. Every field is computed from persisted launches — nothing here is
 * estimated or fetched from third parties.
 */
export interface CreatorStats {
  address: string
  chain: Chain
  /** Total launches by this wallet we have recorded. */
  totalLaunches: number
  /** Launches in the rolling 24h window before `asOf`. */
  launches24h: number
  /** Launches in the rolling 7-day window before `asOf`. */
  launches7d: number
  /** Launches whose bonding curve completed (status = graduated). */
  graduatedLaunches: number
  /** Launches marked rugged in our history. */
  ruggedLaunches: number
  /** graduated / total. Null when there are no launches. */
  successRate: number | null
  /** Timestamp of the earliest launch we observed from this wallet. */
  firstSeenAt: number | null
  /** Timestamp of the latest launch we observed from this wallet. */
  lastSeenAt: number | null
  /** Mean gap between consecutive observed launches. Null with < 2 launches. */
  avgTimeBetweenLaunchesMs: number | null
  /** Deterministic behavioural classification (see CREATOR_TYPES). */
  creatorType: CreatorType
  /** The instant the stats were computed against (rolling windows anchor). */
  asOf: number
}
