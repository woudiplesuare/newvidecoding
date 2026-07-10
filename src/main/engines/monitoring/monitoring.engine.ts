import { BaseEngine } from '../engine.types'
import { blockchainConnector } from '../blockchain/blockchain.connector'
import type { DetectedLaunchEvent, WatchTarget } from '../blockchain/blockchain.connector'
import { alphaScoreEngine } from '../alpha-score/alpha-score.engine'
import { identityEngine } from '../identity/identity.engine'
import { developerRepository } from '@main/repositories'
import { launchService } from '@main/services/launch.service'
import { settingsService } from '@main/services/settings.service'
import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'

const log = createLogger('MonitoringEngine')

/**
 * Orchestrates real-time monitoring.
 *
 * **Live mode (default):** the {@link blockchainConnector}'s Pump.fun provider
 * pushes every real token creation it decodes into {@link handleLiveLaunch},
 * which enriches the event with any known developer identity and hands it to
 * the {@link launchService} — which persists, scores, notifies and broadcasts.
 *
 * **Simulation mode:** the periodic tick polls the simulated provider for the
 * watched developers, exactly as before, so the pipeline stays demoable
 * offline. The mode is re-read from settings on every event/tick, so toggling
 * it takes effect without a restart.
 */
export class MonitoringEngine extends BaseEngine {
  readonly name = 'MonitoringEngine'
  private timer: NodeJS.Timeout | null = null
  private kickoff: NodeJS.Timeout | null = null
  private unsubscribeSettings: (() => void) | null = null
  private ticking = false

  async start(): Promise<void> {
    if (this.state === 'running') return
    this.state = 'starting'
    log.info('Monitoring engine starting')

    // Live launches are pushed the moment the provider decodes them.
    blockchainConnector.onLiveLaunch((event) => this.handleLiveLaunch(event))

    await blockchainConnector.start()
    await identityEngine.start()
    await alphaScoreEngine.start()

    const { monitoringPollIntervalMs, simulationEnabled } = settingsService.getAll()
    this.armTimer(monitoringPollIntervalMs)
    // Run an initial tick shortly after startup so activity is visible quickly.
    this.kickoff = setTimeout(() => void this.tick(), 3_000)

    // React to settings changes without requiring a restart.
    this.unsubscribeSettings = settingsService.subscribe((settings, patch) => {
      if (patch.monitoringPollIntervalMs !== undefined) {
        this.armTimer(settings.monitoringPollIntervalMs)
      }
      if (patch.solanaRpcUrl !== undefined) {
        void blockchainConnector.applySettings({ solanaRpcUrl: settings.solanaRpcUrl })
      }
      if (patch.simulationEnabled !== undefined) {
        this.updateDetail(settings.simulationEnabled)
        log.info('Monitoring mode changed', {
          mode: settings.simulationEnabled ? 'simulation' : 'live'
        })
      }
    })

    this.state = 'running'
    this.startedAt = Date.now()
    this.updateDetail(simulationEnabled)
  }

  async stop(): Promise<void> {
    this.state = 'stopping'
    if (this.timer) clearInterval(this.timer)
    if (this.kickoff) clearTimeout(this.kickoff)
    this.timer = null
    this.kickoff = null
    this.unsubscribeSettings?.()
    this.unsubscribeSettings = null

    await blockchainConnector.stop()
    await identityEngine.stop()
    await alphaScoreEngine.stop()

    this.state = 'idle'
    this.startedAt = null
    log.info('Monitoring engine stopped')
  }

  /**
   * Handle a launch pushed by a live provider (the Pump.fun firehose). Ignored
   * while simulation mode is active so the two feeds never mix.
   */
  private handleLiveLaunch(event: DetectedLaunchEvent): void {
    try {
      const { simulationEnabled } = settingsService.getAll()
      if (simulationEnabled) return
      launchService.record(this.attachDeveloper(event))
    } catch (error) {
      log.error('Failed to record live launch', error)
    }
  }

  /**
   * Enrich a raw on-chain event with a known developer identity: when the
   * creator wallet matches a tracked developer, link the launch to them and
   * lift the provisional score to the developer's own alpha score.
   */
  private attachDeveloper(event: DetectedLaunchEvent): DetectedLaunchEvent {
    if (event.developerId != null) return event
    const developer = developerRepository.findByAddress(event.developerAddress, event.chain)
    if (!developer) return event
    return {
      ...event,
      developerId: developer.id,
      developerName: developer.name,
      alphaScore: Math.max(event.alphaScore, developer.alphaScore)
    }
  }

  /** One monitoring cycle. Guarded so slow polls never overlap. */
  private async tick(): Promise<void> {
    if (this.ticking) return
    this.ticking = true
    try {
      const { simulationEnabled } = settingsService.getAll()
      const targets = this.buildTargets()

      const events = await blockchainConnector.poll(targets, simulationEnabled)
      for (const event of events) {
        launchService.record(simulationEnabled ? event : this.attachDeveloper(event))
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

  private armTimer(intervalMs: number): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = setInterval(() => void this.tick(), intervalMs)
    if (this.state === 'running') {
      this.updateDetail(settingsService.getAll().simulationEnabled)
    }
  }

  private updateDetail(simulationEnabled: boolean): void {
    this.detail = simulationEnabled
      ? 'simulation mode — synthetic launches'
      : 'live mode — streaming Pump.fun launches'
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
