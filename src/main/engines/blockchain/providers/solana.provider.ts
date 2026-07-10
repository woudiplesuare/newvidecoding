import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from '../provider.types'

const log = createLogger('SolanaProvider')

/**
 * Real Solana provider skeleton.
 *
 * STUB: production-shaped surface, no RPC connection yet. A future phase will
 * subscribe to a developer's account via a Solana RPC/WebSocket endpoint (e.g.
 * Helius), watch for SPL-token mint + pool-creation instructions, and translate
 * them into {@link DetectedLaunchEvent}s. Returns nothing until configured.
 */
export class SolanaChainProvider implements ChainProvider {
  readonly name = 'SolanaChainProvider'

  constructor(private readonly rpcUrl?: string) {}

  supports(chain: Chain): boolean {
    return chain === 'solana'
  }

  async start(): Promise<void> {
    log.info('Solana provider started (stub)', { configured: Boolean(this.rpcUrl) })
  }

  async stop(): Promise<void> {
    log.info('Solana provider stopped (stub)')
  }

  async poll(_targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
    return []
  }
}
