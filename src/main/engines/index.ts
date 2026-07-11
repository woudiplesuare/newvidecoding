import type { Engine, EngineStatus } from './engine.types'
import { monitoringEngine } from './monitoring/monitoring.engine'
import { blockchainConnector } from './blockchain/blockchain.connector'
import { alphaScoreEngine } from './alpha-score/alpha-score.engine'
import { identityEngine } from './identity/identity.engine'
import { analyticsEngine } from './analytics/analytics.engine'
import { marketDataEngine } from './market/market-data.engine'
import { createLogger } from '@main/lib/logger'

const log = createLogger('EngineRegistry')

/**
 * Central registry that owns the lifecycle of every background engine. The main
 * process starts/stops engines through this single entry point so ordering and
 * error handling live in one place.
 *
 * The Monitoring Engine internally starts the connector, identity and score
 * engines, so only the top-level engines are registered here to avoid
 * double-starting. The Analytics engine runs independently.
 */
class EngineRegistry {
  private readonly engines: Engine[] = [monitoringEngine, analyticsEngine, marketDataEngine]

  async startAll(): Promise<void> {
    log.info('Starting engines')
    for (const engine of this.engines) {
      try {
        await engine.start()
      } catch (error) {
        log.error(`Failed to start engine ${engine.name}`, error)
      }
    }
  }

  async stopAll(): Promise<void> {
    log.info('Stopping engines')
    for (const engine of [...this.engines].reverse()) {
      try {
        await engine.stop()
      } catch (error) {
        log.error(`Failed to stop engine ${engine.name}`, error)
      }
    }
  }

  statuses(): EngineStatus[] {
    return [
      monitoringEngine.status(),
      blockchainConnector.status(),
      identityEngine.status(),
      alphaScoreEngine.status(),
      analyticsEngine.status(),
      marketDataEngine.status()
    ]
  }
}

export const engineRegistry = new EngineRegistry()

export * from './engine.types'
export { monitoringEngine } from './monitoring/monitoring.engine'
export { blockchainConnector } from './blockchain/blockchain.connector'
export { alphaScoreEngine } from './alpha-score/alpha-score.engine'
export { identityEngine } from './identity/identity.engine'
export { analyticsEngine } from './analytics/analytics.engine'
export { marketDataEngine } from './market/market-data.engine'
