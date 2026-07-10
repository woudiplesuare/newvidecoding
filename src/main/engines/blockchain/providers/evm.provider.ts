import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from '../provider.types'

const log = createLogger('EvmProvider')

const EVM_CHAINS: Chain[] = ['ethereum', 'base', 'bsc']

/**
 * Real EVM provider skeleton.
 *
 * STUB: the surface is production-shaped, but no RPC connection is opened yet.
 * A future phase will inject an RPC URL (per chain) and use a client such as
 * `viem` to watch factory/deployer transactions and decode ERC-20 deploys into
 * {@link DetectedLaunchEvent}s. Until an endpoint is configured it returns no
 * events so it can be registered safely.
 */
export class EvmChainProvider implements ChainProvider {
  readonly name = 'EvmChainProvider'

  constructor(private readonly rpcUrls: Partial<Record<Chain, string>> = {}) {}

  supports(chain: Chain): boolean {
    return EVM_CHAINS.includes(chain)
  }

  async start(): Promise<void> {
    log.info('EVM provider started (stub)', { configured: Object.keys(this.rpcUrls) })
  }

  async stop(): Promise<void> {
    log.info('EVM provider stopped (stub)')
  }

  async poll(_targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
    // No RPC endpoints wired yet — nothing to report.
    return []
  }
}
