import { and, eq, inArray, sql } from 'drizzle-orm'
import type { Chain } from '@shared/constants'
import { isSerialCreator } from '@shared/constants'
import type { CreatorStats } from '@shared/types'
import { launches } from '@main/database/schema'
import type { AppDatabase } from '@main/database/client'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/**
 * Aggregate the observed launch history for a batch of creator wallets in a
 * single grouped query. Timestamps prefer the on-chain block time
 * (`launched_at`) and fall back to our detection time for rows that predate
 * block-time capture, so frequency windows reflect real chain activity.
 *
 * Kept as a standalone function (rather than a repository method) so the smoke
 * test can bundle and run the exact production SQL without an Electron runtime.
 */
export function computeCreatorStats(
  db: AppDatabase,
  creators: string[],
  chain: Chain,
  now = Date.now()
): Map<string, CreatorStats> {
  const stats = new Map<string, CreatorStats>()
  if (creators.length === 0) return stats

  const observedAt = sql<number>`coalesce(${launches.launchedAt}, ${launches.detectedAt})`
  const hourAgo = now - HOUR_MS
  const dayAgo = now - DAY_MS

  const rows = db
    .select({
      creator: launches.creatorAddress,
      launchCount: sql<number>`count(*)`,
      launchesLastHour: sql<number>`sum(case when ${observedAt} >= ${hourAgo} then 1 else 0 end)`,
      launchesLast24h: sql<number>`sum(case when ${observedAt} >= ${dayAgo} then 1 else 0 end)`,
      firstSeenAt: sql<number>`min(${observedAt})`,
      lastSeenAt: sql<number>`max(${observedAt})`
    })
    .from(launches)
    .where(and(inArray(launches.creatorAddress, creators), eq(launches.chain, chain)))
    .groupBy(launches.creatorAddress)
    .all()

  for (const row of rows) {
    if (!row.creator) continue
    stats.set(row.creator, {
      launchCount: row.launchCount,
      launchesLastHour: row.launchesLastHour,
      launchesLast24h: row.launchesLast24h,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
      isSerial: isSerialCreator(row.launchesLastHour, row.launchesLast24h)
    })
  }
  return stats
}
