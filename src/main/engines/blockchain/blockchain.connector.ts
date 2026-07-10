import type { Chain } from '@shared/constants'
import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'

const log = createLogger('BlockchainConnector')

/** A normalised on-chain transfer/mint event. Shape is intentionally minimal. */
export interface ChainEvent {
  chain: Chain
  signature: string
  address: string
  kind: 'transfer' | 'mint' | 'deploy' | 'unknown'
  timestamp: number
  raw?: unknown
}

export type ChainEventHandler = (event: ChainEvent) => void

/**
 * Abstraction over per-chain RPC / websocket providers.
 *
 * STUB: no network connections are opened yet. The public surface (subscribe,
 * unsubscribe, fetch helpers) is defined so the Monitoring Engine can be built
 * against a stable contract; implementations land in a later phase.
 */
export class BlockchainConnector extends BaseEngine {
  readonly name = 'BlockchainConnector'
  private handlers = new Set<ChainEventHandler>()

  async start(): Promise<void> {
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'stub — no providers connected'
    log.info('Blockchain connector started (stub)')
  }

  async stop(): Promise<void> {
    this.handlers.clear()
    this.state = 'idle'
    this.startedAt = null
    log.info('Blockchain connector stopped (stub)')
  }

  /** Register a handler for normalised chain events. Returns an unsubscribe fn. */
  onEvent(handler: ChainEventHandler): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  /** Emit an event to all handlers (used by future provider implementations). */
  protected emit(event: ChainEvent): void {
    for (const handler of this.handlers) handler(event)
  }

  /** STUB: watch an address for activity. No-op until providers are wired. */
  async watchAddress(_chain: Chain, _address: string): Promise<void> {
    log.debug('watchAddress called (stub)', { chain: _chain, address: _address })
  }

  /** STUB: stop watching an address. */
  async unwatchAddress(_chain: Chain, _address: string): Promise<void> {
    log.debug('unwatchAddress called (stub)', { chain: _chain, address: _address })
  }

  /** STUB: fetch recent signatures for an address. Returns empty for now. */
  async getRecentActivity(_chain: Chain, _address: string): Promise<ChainEvent[]> {
    return []
  }
}

export const blockchainConnector = new BlockchainConnector()
