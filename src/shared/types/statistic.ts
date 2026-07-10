/**
 * Time-series style metric snapshots used to power the Statistics page. Each row
 * captures a single named metric value at a point in time so charts can be built
 * without recomputing aggregates on every render.
 */
export interface Statistic {
  id: number
  /** Machine key, e.g. "launches.detected.daily". */
  metric: string
  /** Optional grouping label, e.g. a chain or developer id. */
  scope: string | null
  value: number
  /** Bucket timestamp (epoch ms) the value applies to. */
  capturedAt: number
  createdAt: number
}

export interface CreateStatisticInput {
  metric: string
  scope?: string | null
  value: number
  capturedAt?: number
}

/** Aggregated headline numbers rendered on the Dashboard. */
export interface DashboardSummary {
  trackedDevelopers: number
  monitoredDevelopers: number
  totalLaunches: number
  launchesLast24h: number
  unreadNotifications: number
  averageAlphaScore: number
  topDevelopers: Array<{
    id: number
    name: string
    alphaScore: number
    tier: string
  }>
}
