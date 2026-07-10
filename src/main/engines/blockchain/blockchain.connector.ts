import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'
import { settingsService } from '@main/services/settings.service'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'
import { SimulatedChainProvider } from './providers/simulated.provider'
import { EvmChainProvider } from './providers/evm.provider'
import { PumpFunChainProvider } from './providers/pumpfun.provider'

const log = createLogger('BlockchainConnector')

export type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'

/**
 * Fans watch targets out to registered {@link ChainProvider}s and collects the
 * launches they detect.
 *
 * Two provider "modes" exist:
 *  - **live** (production default) — the {@link PumpFunChainProvider} streams
 *    real token creations from the Pump.fun program over a Solana WebSocket
 *    subscription and pushes them through {@link onLiveLaunch} listeners the
 *    moment they are decoded.
 *  - **simulation** — the {@link SimulatedChainProvider} fabricates launches so
 *    the pipeline is observable offline/demoable.
 *
 * The Monitoring Engine chooses the mode each poll based on user settings, so
 * flipping the "simulated activity" toggle takes effect without a restart.
 */
export class BlockchainConnector extends BaseEngine {
  readonly name = 'BlockchainConnector'

  private readonly simulated = new SimulatedChainProvider()
  private readonly pumpFun = new PumpFunChainProvider()
  private readonly liveProviders: ChainProvider[] = [new EvmChainProvider(), this.pumpFun]
  private liveListener: ((event: DetectedLaunchEvent) => void) | null = null

  /**
   * Register the consumer for push-delivered live launches (the Monitoring
   * Engine). Events buffered before registration are drained by `poll`.
   */
  onLiveLaunch(listener: (event: DetectedLaunchEvent) => void): void {
    this.liveListener = listener
    this.pumpFun.onLaunch((event) => this.liveListener?.(event))
  }

  async start(): Promise<void> {
    this.state = 'starting'
    const { solanaRpcUrl } = settingsService.getAll()
    await this.pumpFun.configure(solanaRpcUrl)

    await this.simulated.start()
    await Promise.all(this.liveProviders.map((p) => p.start()))
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = this.pumpFun.statusDetail()
    log.info('Blockchain connector started')
  }

  async stop(): Promise<void> {
    this.state = 'stopping'
    await this.simulated.stop()
    await Promise.all(this.liveProviders.map((p) => p.stop()))
    this.state = 'idle'
    this.startedAt = null
    log.info('Blockchain connector stopped')
  }

  /** Apply settings changes that affect providers (currently the RPC URL). */
  async applySettings(patch: { solanaRpcUrl?: string }): Promise<void> {
    if (patch.solanaRpcUrl) {
      await this.pumpFun.configure(patch.solanaRpcUrl)
    }
  }

  override status() {
    if (this.state === 'running') this.detail = this.pumpFun.statusDetail()
    return super.status()
  }

  /**
   * Poll the appropriate providers for the given targets and return every
   * launch detected. In simulation mode only the simulated provider runs;
   * otherwise each live provider handles the targets it supports. The
   * Pump.fun firehose ignores targets entirely (it observes every launch),
   * so in live mode the poll runs even with an empty watchlist.
   */
  async poll(targets: WatchTarget[], simulation: boolean): Promise<DetectedLaunchEvent[]> {
    if (simulation) {
      return targets.length > 0 ? this.simulated.poll(targets) : []
    }

    const results = await Promise.all(
      this.liveProviders.map((provider) => {
        if (provider === this.pumpFun) return provider.poll([])
        const supported = targets.filter((t) => provider.supports(t.chain))
        return supported.length > 0 ? provider.poll(supported) : Promise.resolve([])
      })
    )
    return results.flat()
  }
}

export const blockchainConnector = new BlockchainConnector()
