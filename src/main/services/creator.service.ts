import type { CreatorStats, Launch } from '@shared/types'
import type { Chain } from '@shared/constants'
import { launchRepository } from '@main/repositories'
import { classifyCreator } from '@main/engines/alpha-score/score.model'

/**
 * Creator intelligence, derived exclusively from the launches we have
 * persisted. No estimation: if we have not observed something, the field is
 * null and the UI leaves it blank.
 */
export class CreatorService {
  /** Full stats for a creator wallet as of `now` (includes all launches). */
  getStats(address: string, chain: Chain, now = Date.now()): CreatorStats {
    // `before: now + 1` makes the window inclusive of everything recorded so far.
    const agg = launchRepository.aggregateByCreator(address, chain, now + 1)

    const successRate =
      agg.totalLaunches > 0 ? agg.graduatedLaunches / agg.totalLaunches : null

    const avgTimeBetweenLaunchesMs =
      agg.totalLaunches >= 2 && agg.firstSeenAt != null && agg.lastSeenAt != null
        ? (agg.lastSeenAt - agg.firstSeenAt) / (agg.totalLaunches - 1)
        : null

    // `classifyCreator` treats counts as *prior* history; here the aggregate
    // includes the current launch, so a wallet whose entire history is one
    // unremarkable launch is still a New Creator.
    const creatorType =
      agg.totalLaunches === 1 && agg.graduatedLaunches === 0 && agg.ruggedLaunches === 0
        ? 'new'
        : classifyCreator(agg)

    return {
      address,
      chain,
      totalLaunches: agg.totalLaunches,
      launches24h: agg.launches24h,
      launches7d: agg.launches7d,
      graduatedLaunches: agg.graduatedLaunches,
      ruggedLaunches: agg.ruggedLaunches,
      successRate,
      firstSeenAt: agg.firstSeenAt,
      lastSeenAt: agg.lastSeenAt,
      avgTimeBetweenLaunchesMs,
      creatorType,
      asOf: now
    }
  }

  /** Recent launches by a creator, newest first (for the intelligence panel). */
  getRecentLaunches(address: string, chain: Chain, limit = 10): Launch[] {
    return launchRepository.findByCreator(address, chain, limit)
  }
}

export const creatorService = new CreatorService()
