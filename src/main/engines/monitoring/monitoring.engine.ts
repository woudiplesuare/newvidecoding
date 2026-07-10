import { BaseEngine } from '../engine.types'
import { blockchainConnector } from '../blockchain/blockchain.connector'
import type { WatchTarget } from '../blockchain/blockchain.connector'
import { alphaScoreEngine } from '../alpha-score/alpha-score.engine'
import { identityEngine } from '../identity/identity.engine'
import { developerRepository } from '@main/repositories'
import { launchService } from '@main/services/launch.service'
import { settingsService } from '@main/services/settings.service'
import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'

const log = createLogger('MonitoringEngine')

/**
 * Orchestrates real-time monitoring of watched developers.
 *
 * Each tick it asks the {@link blockchainConnector} for launches by the
 * currently-monitored developers, then hands every detected launch to the
 * {@link launchService}, which persists, scores, notifies and broadcasts it.
 *
 * The connector runs in simulation mode while real RPC providers are stubbed;
 * flip the "simulated activity" setting off once live providers are wired.
 */
export class MonitoringEngine extends BaseEngine {
  readonly name = 'MonitoringEngine'
  private timer: NodeJS.Timeout | null = null
  private kickoff: NodeJS.Timeout | null = null
  private ticking = false

  async start(): Promise<void> {
    if (this.state === 'running') return
    this.state = 'starting'
    log.info('Monitoring engine starting')

    await blockchainConnector.start()
    await identityEngine.start()
    await alphaScoreEngine.start()

    const { monitoringPollIntervalMs } = settingsService.getAll()
    this.timer = setInterval(() => void this.tick(), monitoringPollIntervalMs)
    // Run an initial tick shortly after startup so activity is visible quickly.
    this.kickoff = setTimeout(() => void this.tick(), 3_000)

    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = `polling every ${monitoringPollIntervalMs}ms`
  }

  async stop(): Promise<void> {
    this.state = 'stopping'
    if (this.timer) clearInterval(this.timer)
    if (this.kickoff) clearTimeout(this.kickoff)
    this.timer = null
    this.kickoff = null

    await blockchainConnector.stop()
    await identityEngine.stop()
    await alphaScoreEngine.stop()

    this.state = 'idle'
    this.startedAt = null
    log.info('Monitoring engine stopped')
  }

  /** One monitoring cycle. Guarded so slow polls never overlap. */
  private async tick(): Promise<void> {
    if (this.ticking) return
    this.ticking = true
    try {
      const { simulationEnabled } = settingsService.getAll()
      const targets = this.buildTargets()
      // Live detection is program-scoped (all new Pump.fun tokens), so it runs
      // even with no watched developers. Simulation needs targets to act on.
      if (simulationEnabled && targets.length === 0) return

      const events = await blockchainConnector.poll(targets, simulationEnabled)
      for (const event of events) {
        launchService.record(event)
      }
      if (events.length > 0) {
        log.debug('Monitoring tick recorded launches', { count: events.length })
      }
    } catch (error) {
      log.error('Monitoring tick failed', error)
    } finally {
      this.ticking = false
    }
  }

  /** Build the list of wallets to watch from the monitored developers. */
  private buildTargets(): WatchTarget[] {
    return developerRepository.findAll({ monitoringEnabled: true }).map((dev) => ({
      developerId: dev.id,
      developerName: dev.name,
      address: dev.primaryAddress,
      chain: dev.chain as Chain
    }))
  }
}

export const monitoringEngine = new MonitoringEngine()
