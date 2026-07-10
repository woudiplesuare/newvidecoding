import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'
import { SimulatedChainProvider } from './providers/simulated.provider'
import { EvmChainProvider } from './providers/evm.provider'
import { SolanaChainProvider } from './providers/solana.provider'

const log = createLogger('BlockchainConnector')

export type { ChainProvider, DetectedLaunchEvent, WatchTarget } from './provider.types'

/**
 * Fans watch targets out to registered {@link ChainProvider}s and collects the
 * launches they detect.
 *
 * Two provider "modes" exist:
 *  - **live** (default) — the real Solana provider watches the Pump.fun program
 *    for new token launches. The EVM provider remains an inert stub.
 *  - **simulation** — the {@link SimulatedChainProvider} fabricates launches, for
 *    demos before an RPC endpoint is configured.
 *
 * The Monitoring Engine chooses the mode each poll based on user settings, so
 * flipping the "simulated activity" toggle takes effect without a restart.
 */
export class BlockchainConnector extends BaseEngine {
  readonly name = 'BlockchainConnector'

  private readonly simulated = new SimulatedChainProvider()
  private readonly liveProviders: ChainProvider[] = [
    new EvmChainProvider(),
    new SolanaChainProvider()
  ]

  async start(): Promise<void> {
    this.state = 'starting'
    await this.simulated.start()
    await Promise.all(this.liveProviders.map((p) => p.start()))
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'live (Solana/Pump.fun) + simulation providers ready'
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

  /**
   * Poll the appropriate providers and return every launch detected.
   *
   * In simulation mode only the simulated provider runs, and it needs watch
   * targets to fabricate against. In live mode every provider is polled
   * regardless of targets: real detection (e.g. new Pump.fun tokens) is
   * program-scoped, not developer-scoped, so launches surface even when no
   * developer is being watched. Targets are still forwarded so providers can
   * tag launches whose creator matches a monitored developer.
   */
  async poll(targets: WatchTarget[], simulation: boolean): Promise<DetectedLaunchEvent[]> {
    if (simulation) {
      if (targets.length === 0) return []
      return this.simulated.poll(targets)
    }

    const results = await Promise.all(
      this.liveProviders.map((provider) => {
        const supported = targets.filter((t) => provider.supports(t.chain))
        return provider.poll(supported)
      })
    )
    return results.flat()
  }
}

export const blockchainConnector = new BlockchainConnector()
