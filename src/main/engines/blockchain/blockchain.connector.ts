import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'
import { settingsService } from '@main/services/settings.service'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'
import { EvmChainProvider } from './providers/evm.provider'
import { PumpFunChainProvider } from './providers/pumpfun.provider'

const log = createLogger('BlockchainConnector')

export type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'

/**
 * Fans watch targets out to registered {@link ChainProvider}s and collects the
 * launches they detect.
 *
 * The {@link PumpFunChainProvider} streams real token creations from the
 * Pump.fun program over a Solana WebSocket subscription and pushes them
 * through {@link onLiveLaunch} listeners the moment they are decoded. Every
 * event in the pipeline originates from a real on-chain transaction — there is
 * no synthetic/demo data source.
 */
export class BlockchainConnector extends BaseEngine {
  readonly name = 'BlockchainConnector'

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

    await Promise.all(this.liveProviders.map((p) => p.start()))
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = this.pumpFun.statusDetail()
    log.info('Blockchain connector started')
  }

  async stop(): Promise<void> {
    this.state = 'stopping'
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
   * Poll every provider for the given targets and return the launches
   * detected. The Pump.fun firehose ignores targets entirely (it observes
   * every launch), so the poll runs even with an empty watchlist — it drains
   * any events buffered before the push listener was registered.
   */
  async poll(targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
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
