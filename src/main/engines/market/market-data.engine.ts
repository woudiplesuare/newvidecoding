import { Connection, PublicKey } from '@solana/web3.js'
import type { Launch } from '@shared/types'
import { IPC } from '@shared/types'
import { BaseEngine } from '../engine.types'
import { launchRepository } from '@main/repositories'
import { settingsService } from '@main/services/settings.service'
import { broadcast } from '@main/lib/events'
import { createLogger } from '@main/lib/logger'
import {
  computeCurveMarket,
  decodeBondingCurveAccount
} from '../blockchain/bondingcurve.decoder'
import { solPriceService } from './sol-price.service'

const log = createLogger('MarketDataEngine')

/** How often recent launches get their bonding curve refreshed. */
const REFRESH_INTERVAL_MS = 45_000
/** Only launches detected within this window are auto-refreshed. */
const REFRESH_WINDOW_MS = 24 * 60 * 60 * 1000
/** getMultipleAccounts hard limit per request. */
const MAX_ACCOUNTS_PER_CALL = 100

/**
 * Keeps on-chain market state fresh for recent launches.
 *
 * Every cycle it batches the bonding-curve accounts of recent, not-yet
 * graduated launches into a single `getMultipleAccounts` RPC call, decodes the
 * real account bytes and persists SOL raised, curve progress, total supply and
 * market cap — in SOL and in USD via a cached live SOL/USD quote (when no
 * trustworthy quote exists the USD field is stored as null, never guessed).
 * A curve whose `complete` flag is set marks the launch as graduated, which in
 * turn feeds the creator-history score of that wallet's future launches.
 *
 * Nothing is ever estimated: a launch whose account cannot be fetched simply
 * keeps blank market fields until the next successful refresh.
 */
export class MarketDataEngine extends BaseEngine {
  readonly name = 'MarketDataEngine'
  private timer: NodeJS.Timeout | null = null
  private connection: Connection | null = null
  private connectionUrl: string | null = null
  private refreshing = false
  private refreshedCount = 0

  async start(): Promise<void> {
    if (this.state === 'running') return
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'bonding-curve refresher idle'
    this.timer = setInterval(() => void this.refreshRecent(), REFRESH_INTERVAL_MS)
    log.info('Market data engine started')
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.connection = null
    this.connectionUrl = null
    this.state = 'idle'
    this.startedAt = null
    log.info('Market data engine stopped')
  }

  /** On-demand refresh of a single launch (row expanded in the UI). */
  async refreshLaunch(id: number): Promise<Launch | null> {
    const launch = launchRepository.findById(id)
    if (!launch || launch.chain !== 'solana' || !launch.bondingCurveAddress) return launch
    const updated = await this.fetchAndApply([launch])
    return updated[0] ?? launchRepository.findById(id)
  }

  /** Periodic pass over the recent, still-live launches. */
  private async refreshRecent(): Promise<void> {
    if (this.refreshing) return
    this.refreshing = true
    try {
      const candidates = launchRepository.findMarketRefreshCandidates(
        Date.now() - REFRESH_WINDOW_MS,
        MAX_ACCOUNTS_PER_CALL
      )
      if (candidates.length === 0) return
      const updated = await this.fetchAndApply(candidates)
      if (updated.length > 0) {
        broadcast(IPC.events.launchesUpdated, updated)
        this.refreshedCount += updated.length
      }
      this.detail = `bonding-curve refresher · ${this.refreshedCount} updates applied`
    } catch (error) {
      log.warn('Market refresh cycle failed', error)
    } finally {
      this.refreshing = false
    }
  }

  /**
   * Fetch the bonding-curve accounts for the given launches in one batched RPC
   * call, decode them and persist the results. Returns the updated launches.
   */
  private async fetchAndApply(launches: Launch[]): Promise<Launch[]> {
    const connection = this.getConnection()
    if (!connection) return []

    const withCurve = launches.filter((l) => l.bondingCurveAddress)
    if (withCurve.length === 0) return []

    const keys = withCurve.map((l) => new PublicKey(l.bondingCurveAddress as string))
    const accounts = await connection.getMultipleAccountsInfo(keys, 'confirmed')

    // One cached live SOL/USD quote per batch. When no trustworthy quote is
    // available the USD market cap is persisted as null — the field stays
    // empty in the UI rather than showing a value derived from a dead price.
    const solUsd = await solPriceService.getPriceUsd()

    const updated: Launch[] = []
    for (let i = 0; i < withCurve.length; i++) {
      const account = accounts[i]
      if (!account) continue
      const state = decodeBondingCurveAccount(Buffer.from(account.data))
      if (!state) continue
      const market = computeCurveMarket(state)
      const row = launchRepository.updateMarket(withCurve[i].id, {
        marketCapSol: market.marketCapSol,
        marketCapUsd:
          market.marketCapSol != null && solUsd != null ? market.marketCapSol * solUsd : null,
        solRaised: market.solRaised,
        curveProgress: market.curveProgress,
        tokenSupply: market.tokenSupply,
        graduated: market.complete
      })
      if (row) updated.push(row)
    }
    return updated
  }

  /** Lazily (re)create the RPC connection, following the settings URL. */
  private getConnection(): Connection | null {
    const { solanaRpcUrl } = settingsService.getAll()
    const url = solanaRpcUrl.trim()
    if (!url) return null
    if (!this.connection || this.connectionUrl !== url) {
      this.connection = new Connection(url, { commitment: 'confirmed' })
      this.connectionUrl = url
    }
    return this.connection
  }
}

export const marketDataEngine = new MarketDataEngine()
