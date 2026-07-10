import { BaseEngine } from '../engine.types'
import { statisticRepository } from '@main/repositories'
import { createLogger } from '@main/lib/logger'

const log = createLogger('AnalyticsEngine')

export interface AnalyticsSnapshot {
  generatedAt: number
  metrics: Record<string, number>
}

/**
 * Historical analytics & aggregation.
 *
 * STUB: the periodic rollup loop is defined but disabled. `computeSnapshot`
 * returns an empty snapshot for now; later it will crunch launch/developer
 * history into the `statistics` table for charting.
 */
export class AnalyticsEngine extends BaseEngine {
  readonly name = 'AnalyticsEngine'

  async start(): Promise<void> {
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'stub — rollups not yet scheduled'
    log.info('Analytics engine started (stub)')
  }

  async stop(): Promise<void> {
    this.state = 'idle'
    this.startedAt = null
    log.info('Analytics engine stopped (stub)')
  }

  /** STUB: compute an analytics snapshot. Returns no metrics yet. */
  async computeSnapshot(): Promise<AnalyticsSnapshot> {
    return { generatedAt: Date.now(), metrics: {} }
  }

  /** STUB: persist a metric point (wired to the repository for convenience). */
  recordMetric(metric: string, value: number, scope?: string): void {
    statisticRepository.record({ metric, value, scope: scope ?? null })
    log.debug('Recorded metric', { metric, value, scope })
  }
}

export const analyticsEngine = new AnalyticsEngine()
