import type { DashboardSummary, Statistic } from '@shared/types'
import {
  developerRepository,
  launchRepository,
  notificationRepository,
  statisticRepository
} from '@main/repositories'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Read-model builder for the Dashboard and Statistics pages. Everything here is
 * derived from the repositories; nothing is mutated.
 */
export class StatisticsService {
  dashboard(): DashboardSummary {
    const topDevelopers = developerRepository
      .findAll({ sortField: 'alphaScore', sortDirection: 'desc' })
      .slice(0, 5)
      .map((d) => ({ id: d.id, name: d.name, alphaScore: d.alphaScore, tier: d.tier }))

    return {
      trackedDevelopers: developerRepository.count(),
      monitoredDevelopers: developerRepository.countMonitored(),
      totalLaunches: launchRepository.count(),
      launchesLast24h: launchRepository.countSince(Date.now() - DAY_MS),
      unreadNotifications: notificationRepository.countUnread(),
      averageAlphaScore: statisticRepository.averageDeveloperAlphaScore(),
      topDevelopers
    }
  }

  /**
   * Chart series. The two launch metrics are computed live from the
   * `launches` table (real detections only); anything else falls back to
   * recorded statistic snapshots.
   */
  series(metric: string): Statistic[] {
    if (metric === 'launches.detected.daily') {
      return this.launchDailySeries(metric, (d) => d.count)
    }
    if (metric === 'alpha.average.daily') {
      return this.launchDailySeries(metric, (d) => d.avgAlpha, true)
    }
    return statisticRepository.findByMetric(metric)
  }

  private launchDailySeries(
    metric: string,
    pick: (d: { count: number; avgAlpha: number }) => number,
    skipEmptyDays = false
  ): Statistic[] {
    return launchRepository
      .dailyStats(14)
      .filter((d) => !skipEmptyDays || d.count > 0)
      .map((d, index) => ({
        id: index + 1,
        metric,
        scope: null,
        value: pick(d),
        capturedAt: d.bucketStart,
        createdAt: d.bucketStart
      }))
  }
}

export const statisticsService = new StatisticsService()
