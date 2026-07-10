import { BaseEngine } from '../engine.types'
import { blockchainConnector } from '../blockchain/blockchain.connector'
import { alphaScoreEngine } from '../alpha-score/alpha-score.engine'
import { identityEngine } from '../identity/identity.engine'
import { developerRepository } from '@main/repositories'
import { settingsService } from '@main/services/settings.service'
import { createLogger } from '@main/lib/logger'

const log = createLogger('MonitoringEngine')

/**
 * Orchestrates real-time monitoring of watched developers.
 *
 * STUB: on start it wires up the (stubbed) blockchain connector and prepares a
 * polling loop, but the loop performs no work yet — it simply records that it is
 * running. When the connector begins emitting real events, this engine will
 * enrich them via the Identity and Alpha Score engines and raise notifications.
 */
export class MonitoringEngine extends BaseEngine {
  readonly name = 'MonitoringEngine'
  private timer: NodeJS.Timeout | null = null
  private unsubscribe: (() => void) | null = null

  async start(): Promise<void> {
    if (this.state === 'running') return
    this.state = 'starting'
    log.info('Monitoring engine starting (stub)')

    await blockchainConnector.start()
    await identityEngine.start()
    await alphaScoreEngine.start()

    this.unsubscribe = blockchainConnector.onEvent((event) => {
      // Future: enrich + score + notify. No-op during the foundation phase.
      log.debug('Received chain event (ignored in stub)', event)
    })

    const { monitoringPollIntervalMs } = settingsService.getAll()
    this.timer = setInterval(() => this.tick(), monitoringPollIntervalMs)

    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'stub — polling loop idle'
  }

  async stop(): Promise<void> {
    this.state = 'stopping'
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.unsubscribe?.()
    this.unsubscribe = null

    await blockchainConnector.stop()
    await identityEngine.stop()
    await alphaScoreEngine.stop()

    this.state = 'idle'
    this.startedAt = null
    log.info('Monitoring engine stopped (stub)')
  }

  /**
   * STUB polling tick. Enumerates monitored developers so the wiring is proven,
   * but performs no on-chain lookups yet.
   */
  private tick(): void {
    const monitored = developerRepository.findAll({ monitoringEnabled: true })
    log.debug('Monitoring tick (stub)', { watching: monitored.length })
  }
}

export const monitoringEngine = new MonitoringEngine()
