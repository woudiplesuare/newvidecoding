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
 * The {@link blockchainConnector}'s Pump.fun provider pushes every real token
 * creation it decodes into {@link handleLiveLaunch}, which enriches the event
 * with any known developer identity and hands it to the {@link launchService}
 * — which persists, scores, notifies and broadcasts. Every launch that enters
 * the pipeline originates from a real on-chain transaction.
 *
 * The periodic tick exists only to drain events buffered by providers before
 * the push listener attached (and to service future poll-based providers).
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

    const { monitoringPollIntervalMs } = settingsService.getAll()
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
    })

    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'live — streaming Pump.fun launches'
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

  /** Handle a launch pushed by a live provider (the Pump.fun firehose). */
  private handleLiveLaunch(event: DetectedLaunchEvent): void {
    try {
      launchService.record(this.attachDeveloper(event))
    } catch (error) {
      log.error('Failed to record live launch', error)
    }
  }

  /**
   * Enrich a raw on-chain event with a known developer identity: when the
   * creator wallet exactly matches a tracked developer's address on the same
   * chain, link the launch to them and lift the provisional score to the
   * developer's own alpha score. Events never arrive with a developer already
   * attached — the linkage is established here and nowhere else.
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
      const targets = this.buildTargets()

      const events = await blockchainConnector.poll(targets)
      for (const event of events) {
        launchService.record(this.attachDeveloper(event))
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
