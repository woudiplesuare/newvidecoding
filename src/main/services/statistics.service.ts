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

  series(metric: string): Statistic[] {
    return statisticRepository.findByMetric(metric)
  }
}

export const statisticsService = new StatisticsService()
