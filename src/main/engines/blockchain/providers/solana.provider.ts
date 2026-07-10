import { Connection, PublicKey, type Logs } from '@solana/web3.js'
import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'
import { settingsService } from '@main/services/settings.service'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from '../provider.types'
import { PUMP_FUN_PROGRAM_ID, decodePumpFunCreate } from './pumpfun.codec'

const log = createLogger('SolanaProvider')

/** Last-resort public endpoint. A dedicated Helius/QuickNode RPC is recommended. */
const DEFAULT_PUBLIC_RPC = 'https://api.mainnet-beta.solana.com'

/** Cap the in-memory queue and de-dupe set so a long session can't grow unbounded. */
const MAX_QUEUE = 500
const MAX_SEEN = 5_000

interface ResolvedEndpoint {
  httpUrl: string
  /** Human-readable label for logs (never contains the API key). */
  label: string
}

/**
 * Resolve the Solana RPC endpoint from user settings.
 *  1. Helius (if an API key is configured) — the recommended default.
 *  2. A custom RPC URL (e.g. QuickNode or any standard Solana endpoint).
 *  3. The public mainnet-beta endpoint as a last resort.
 *
 * Only an HTTP URL is returned; `@solana/web3.js` derives the matching WebSocket
 * endpoint (used for the logs subscription) automatically.
 */
function resolveEndpoint(): ResolvedEndpoint {
  const { heliusApiKey, solanaRpcUrl } = settingsService.getAll()

  const key = heliusApiKey?.trim()
  if (key) {
    return { httpUrl: `https://mainnet.helius-rpc.com/?api-key=${key}`, label: 'Helius' }
  }

  const custom = solanaRpcUrl?.trim()
  if (custom) {
    return { httpUrl: custom, label: custom }
  }

  return { httpUrl: DEFAULT_PUBLIC_RPC, label: 'public mainnet-beta' }
}

/**
 * Real Solana provider.
 *
 * Opens a WebSocket logs subscription to the Pump.fun program and turns each
 * on-chain token-creation event into a {@link DetectedLaunchEvent}. Because the
 * surrounding pipeline is poll-based, detected launches are buffered in a queue
 * that {@link poll} drains on each monitoring tick. Nothing is ever fabricated —
 * every event corresponds to a real transaction signature.
 */
export class SolanaChainProvider implements ChainProvider {
  readonly name = 'SolanaChainProvider'

  private connection: Connection | null = null
  private subscriptionId: number | null = null
  private activeUrl: string | null = null
  private readonly queue: DetectedLaunchEvent[] = []
  private readonly seenMints = new Set<string>()

  supports(chain: Chain): boolean {
    return chain === 'solana'
  }

  async start(): Promise<void> {
    this.connect()
  }

  async stop(): Promise<void> {
    await this.disconnect()
  }

  /**
   * Drain buffered launches. Also reconnects if the RPC endpoint changed in
   * Settings since the last poll, so configuration updates take effect without
   * restarting the app. `targets` are used only to tag launches whose creator
   * wallet matches a monitored developer.
   */
  async poll(targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
    await this.ensureCurrentEndpoint()
    if (this.queue.length === 0) return []

    const drained = this.queue.splice(0, this.queue.length)
    const byAddress = new Map(targets.map((t) => [t.address, t]))
    return drained.map((event) => {
      const match = byAddress.get(event.developerAddress)
      return match
        ? { ...event, developerId: match.developerId, developerName: match.developerName }
        : event
    })
  }

  private connect(): void {
    const endpoint = resolveEndpoint()
    try {
      const connection = new Connection(endpoint.httpUrl, { commitment: 'confirmed' })
      // onLogs opens a `logsSubscribe` over the WebSocket for any transaction
      // mentioning the Pump.fun program. web3.js manages reconnection internally.
      const subscriptionId = connection.onLogs(
        new PublicKey(PUMP_FUN_PROGRAM_ID),
        (logs) => this.handleLogs(logs),
        'confirmed'
      )
      this.connection = connection
      this.subscriptionId = subscriptionId
      this.activeUrl = endpoint.httpUrl
      log.info('Subscribed to Pump.fun program logs', { endpoint: endpoint.label })
    } catch (error) {
      this.connection = null
      this.subscriptionId = null
      this.activeUrl = null
      log.error('Failed to connect to Solana RPC', error)
    }
  }

  private async disconnect(): Promise<void> {
    if (this.connection && this.subscriptionId != null) {
      try {
        await this.connection.removeOnLogsListener(this.subscriptionId)
      } catch (error) {
        log.warn('Failed to remove Solana logs listener', error)
      }
    }
    this.connection = null
    this.subscriptionId = null
    this.activeUrl = null
  }

  private async ensureCurrentEndpoint(): Promise<void> {
    const endpoint = resolveEndpoint()
    if (this.connection && endpoint.httpUrl === this.activeUrl) return
    if (this.connection) {
      log.info('Solana RPC endpoint changed — reconnecting')
      await this.disconnect()
    }
    this.connect()
  }

  /** Translate a Pump.fun program log batch into a queued launch event. */
  private handleLogs(logs: Logs): void {
    if (logs.err) return

    const created = decodePumpFunCreate(logs.logs)
    if (!created) return
    if (this.seenMints.has(created.mint)) return

    if (this.seenMints.size >= MAX_SEEN) this.seenMints.clear()
    this.seenMints.add(created.mint)

    const event: DetectedLaunchEvent = {
      chain: 'solana',
      developerId: null,
      developerName: null,
      developerAddress: created.creator,
      tokenAddress: created.mint,
      name: created.name || created.symbol || 'Unknown token',
      symbol: created.symbol || '???',
      alphaScore: 0,
      marketCapUsd: null,
      liquidityUsd: null,
      timestamp: Date.now(),
      signature: logs.signature
    }

    this.queue.push(event)
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE)
    log.info('Detected Pump.fun launch', {
      symbol: event.symbol,
      mint: event.tokenAddress,
      signature: event.signature
    })
  }
}
