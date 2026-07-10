import { IPC } from '@shared/types'
import { statisticsService } from '@main/services'
import { handle } from './handler'

export function registerStatisticsHandlers(): void {
  handle(IPC.statistics.dashboard, () => statisticsService.dashboard())
  handle(IPC.statistics.series, (_e, metric: string) => statisticsService.series(metric))
}
