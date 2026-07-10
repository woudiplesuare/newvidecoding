import type { Chain } from '@shared/constants'

/** A wallet the monitoring engine wants a provider to watch. */
export interface WatchTarget {
  developerId: number
  developerName: string
  address: string
  chain: Chain
}

/**
 * A normalised "new token launch detected" event. This is the single shape the
 * Monitoring Engine consumes, regardless of which chain/provider produced it.
 */
export interface DetectedLaunchEvent {
  chain: Chain
  developerId: number | null
  developerName: string | null
  developerAddress: string
  tokenAddress: string
  name: string
  symbol: string
  /** Provisional score attached by the provider; refined later by the Alpha engine. */
  alphaScore: number
  marketCapUsd: number | null
  liquidityUsd: number | null
  timestamp: number
  /** On-chain transaction signature that produced this launch. */
  signature: string
}

/**
 * A source of on-chain activity for one or more chains. Providers are polled by
 * the {@link BlockchainConnector}; each returns the launches it observed for the
 * given watch targets since the last poll.
 */
export interface ChainProvider {
  readonly name: string
  /** Whether this provider can service the given chain. */
  supports(chain: Chain): boolean
  start(): Promise<void>
  stop(): Promise<void>
  /** Return any launches detected for the supplied targets. */
  poll(targets: WatchTarget[]): Promise<DetectedLaunchEvent[]>
}
