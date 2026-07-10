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
 * During the foundation+ phase two provider "modes" exist:
 *  - **simulation** — the {@link SimulatedChainProvider} fabricates launches so
 *    the pipeline is observable end-to-end.
 *  - **live** — the real EVM/Solana providers (currently inert stubs) take over.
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
    this.detail = 'simulation + live providers ready'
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
   * Poll the appropriate providers for the given targets and return every
   * launch detected. In simulation mode only the simulated provider runs;
   * otherwise each live provider handles the targets it supports.
   */
  async poll(targets: WatchTarget[], simulation: boolean): Promise<DetectedLaunchEvent[]> {
    if (targets.length === 0) return []

    if (simulation) {
      return this.simulated.poll(targets)
    }

    const results = await Promise.all(
      this.liveProviders.map((provider) => {
        const supported = targets.filter((t) => provider.supports(t.chain))
        return supported.length > 0 ? provider.poll(supported) : Promise.resolve([])
      })
    )
    return results.flat()
  }
}

export const blockchainConnector = new BlockchainConnector()
