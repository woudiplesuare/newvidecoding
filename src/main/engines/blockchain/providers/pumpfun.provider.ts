import { Connection, PublicKey, type Logs } from '@solana/web3.js'
import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from '../provider.types'
import { PUMP_FUN_PROGRAM_ID, decodeCreateEventsFromLogs } from '../pumpfun.decoder'

const log = createLogger('PumpFunProvider')

/** Baseline score for a launch by a creator we know nothing about yet. */
const UNKNOWN_CREATOR_ALPHA = 35

/** How often the watchdog checks the subscription's pulse. */
const WATCHDOG_INTERVAL_MS = 30_000
/**
 * Pump.fun produces a constant stream of transactions (buys/sells/creates), so
 * a subscription that has been silent this long is almost certainly dead and
 * gets torn down and re-established.
 */
const STALE_AFTER_MS = 120_000
/** Backoff schedule for re-establishing a failed subscription. */
const RECONNECT_BACKOFF_MS = [2_000, 5_000, 15_000, 30_000, 60_000]

/** Cap for the internal queue drained by `poll` when no push listener is set. */
const MAX_QUEUE = 500
/** Number of recently seen mints remembered for in-memory de-duplication. */
const MAX_SEEN_MINTS = 2_000

/**
 * Live Pump.fun launch detector.
 *
 * Subscribes over WebSocket (`logsSubscribe`) to every transaction that
 * mentions the Pump.fun bonding-curve program, pre-filters for `create`
 * instructions and decodes the emitted Anchor `CreateEvent` into a
 * {@link DetectedLaunchEvent} carrying the mint, name, symbol, creator wallet,
 * metadata URI, block timestamp and transaction signature.
 *
 * Delivery is push-first: when a listener is registered via {@link onLaunch}
 * events are handed over the moment they are decoded; otherwise they are
 * buffered and drained by {@link poll}. A watchdog restarts the subscription
 * whenever the log stream goes silent, and failed (re)subscriptions retry with
 * exponential backoff, so the provider survives RPC hiccups unattended.
 */
export class PumpFunChainProvider implements ChainProvider {
  readonly name = 'PumpFunChainProvider'

  private rpcUrl: string | null = null
  private connection: Connection | null = null
  private subscriptionId: number | null = null
  private running = false

  private listener: ((event: DetectedLaunchEvent) => void) | null = null
  private queue: DetectedLaunchEvent[] = []
  private seenMints = new Set<string>()

  private watchdog: NodeJS.Timeout | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private reconnectAttempt = 0
  private lastActivityAt = 0

  private detectedCount = 0
  private reconnectCount = 0

  supports(chain: Chain): boolean {
    return chain === 'solana'
  }

  /** Register a push listener invoked for every decoded launch. */
  onLaunch(listener: (event: DetectedLaunchEvent) => void): void {
    this.listener = listener
  }

  /**
   * Set (or change) the RPC endpoint. When the provider is already running and
   * the URL actually changed, the subscription is restarted transparently.
   */
  async configure(rpcUrl: string): Promise<void> {
    const next = rpcUrl.trim()
    if (!next || next === this.rpcUrl) return
    this.rpcUrl = next
    if (this.running) {
      log.info('RPC endpoint changed — restarting subscription', { rpcUrl: next })
      await this.teardownSubscription()
      await this.subscribe()
    }
  }

  async start(): Promise<void> {
    if (this.running) return
    this.running = true
    this.detectedCount = 0
    this.reconnectCount = 0
    await this.subscribe()
    this.watchdog = setInterval(() => this.checkPulse(), WATCHDOG_INTERVAL_MS)
    log.info('Pump.fun provider started', { rpcUrl: this.rpcUrl })
  }

  async stop(): Promise<void> {
    this.running = false
    if (this.watchdog) clearInterval(this.watchdog)
    this.watchdog = null
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
    await this.teardownSubscription()
    this.queue = []
    log.info('Pump.fun provider stopped')
  }

  /** Drain buffered events. Targets are irrelevant: this is a firehose feed. */
  async poll(_targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
    const drained = this.queue
    this.queue = []
    return drained
  }

  /** Human-readable status used for the engine status bar. */
  statusDetail(): string {
    if (!this.running) return 'pump.fun feed stopped'
    if (this.subscriptionId == null) return 'pump.fun feed connecting…'
    return `pump.fun live · ${this.detectedCount} launches detected${
      this.reconnectCount > 0 ? ` · ${this.reconnectCount} reconnects` : ''
    }`
  }

  // -------------------------------------------------------------------------
  // Subscription lifecycle
  // -------------------------------------------------------------------------

  private async subscribe(): Promise<void> {
    if (!this.running || !this.rpcUrl) return
    try {
      this.connection = new Connection(this.rpcUrl, { commitment: 'confirmed' })
      this.subscriptionId = this.connection.onLogs(
        new PublicKey(PUMP_FUN_PROGRAM_ID),
        (logs) => this.handleLogs(logs),
        'confirmed'
      )
      this.lastActivityAt = Date.now()
      this.reconnectAttempt = 0
      log.info('Subscribed to Pump.fun program logs', {
        rpcUrl: this.rpcUrl,
        subscriptionId: this.subscriptionId
      })
    } catch (error) {
      log.error('Failed to subscribe to Pump.fun logs', error)
      this.scheduleReconnect()
    }
  }

  private async teardownSubscription(): Promise<void> {
    const { connection, subscriptionId } = this
    this.connection = null
    this.subscriptionId = null
    if (connection && subscriptionId != null) {
      try {
        await connection.removeOnLogsListener(subscriptionId)
      } catch (error) {
        // The socket may already be gone — nothing to clean up in that case.
        log.debug('Ignoring error while removing logs listener', error)
      }
    }
  }

  /** Watchdog tick: restart the subscription if the log stream went silent. */
  private checkPulse(): void {
    if (!this.running || this.subscriptionId == null) return
    const silentFor = Date.now() - this.lastActivityAt
    if (silentFor < STALE_AFTER_MS) return
    log.warn('Pump.fun log stream is silent — resubscribing', { silentForMs: silentFor })
    this.reconnectCount++
    void this.teardownSubscription().then(() => this.subscribe())
  }

  private scheduleReconnect(): void {
    if (!this.running || this.reconnectTimer) return
    const delay =
      RECONNECT_BACKOFF_MS[Math.min(this.reconnectAttempt, RECONNECT_BACKOFF_MS.length - 1)]
    this.reconnectAttempt++
    this.reconnectCount++
    log.info('Scheduling Pump.fun resubscribe', { attempt: this.reconnectAttempt, delayMs: delay })
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      void this.teardownSubscription().then(() => this.subscribe())
    }, delay)
  }

  // -------------------------------------------------------------------------
  // Event handling
  // -------------------------------------------------------------------------

  private handleLogs(logs: Logs): void {
    // Any traffic — creates, buys, sells — proves the subscription is alive.
    this.lastActivityAt = Date.now()

    if (logs.err) return

    let events
    try {
      events = decodeCreateEventsFromLogs(logs.logs)
    } catch (error) {
      log.warn('Failed to decode Pump.fun logs', { signature: logs.signature, error })
      return
    }

    for (const event of events) {
      if (this.seenMints.has(event.mint)) continue
      this.remember(event.mint)
      this.detectedCount++

      const detected: DetectedLaunchEvent = {
        chain: 'solana',
        developerId: null,
        developerName: null,
        developerAddress: event.creator,
        tokenAddress: event.mint,
        name: event.name,
        symbol: event.symbol,
        signature: logs.signature,
        metadataUri: event.uri || null,
        alphaScore: UNKNOWN_CREATOR_ALPHA,
        marketCapUsd: null,
        liquidityUsd: null,
        timestamp: event.timestamp
      }

      log.info('Pump.fun launch detected', {
        mint: detected.tokenAddress,
        symbol: detected.symbol,
        creator: detected.developerAddress,
        signature: detected.signature
      })

      if (this.listener) {
        try {
          this.listener(detected)
        } catch (error) {
          log.error('Launch listener threw', error)
        }
      } else {
        this.queue.push(detected)
        if (this.queue.length > MAX_QUEUE) this.queue.shift()
      }
    }
  }

  private remember(mint: string): void {
    this.seenMints.add(mint)
    if (this.seenMints.size > MAX_SEEN_MINTS) {
      // Sets iterate in insertion order, so this evicts the oldest entry.
      const oldest = this.seenMints.values().next().value
      if (oldest) this.seenMints.delete(oldest)
    }
  }
}
