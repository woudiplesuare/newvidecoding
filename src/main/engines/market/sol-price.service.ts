import { createLogger } from '@main/lib/logger'

const log = createLogger('SolPriceService')

/** A fresh quote is served from cache for this long before refetching. */
const CACHE_TTL_MS = 60_000
/** After a failed refresh, the last known price is still usable for this long. */
const STALE_MAX_MS = 10 * 60_000
/** Per-request timeout. */
const FETCH_TIMEOUT_MS = 5_000

interface PriceSource {
  name: string
  url: string
  /** Extract the USD price from the endpoint's JSON payload. */
  parse: (json: unknown) => number | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

/**
 * Public spot-price endpoints, tried in order. Both return the live SOL/USD
 * quote; nothing is ever hardcoded or estimated.
 */
const SOURCES: PriceSource[] = [
  {
    name: 'CoinGecko',
    url: 'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd',
    parse: (json) => {
      const solana = asRecord(asRecord(json)?.solana)
      const usd = solana?.usd
      return typeof usd === 'number' ? usd : null
    }
  },
  {
    name: 'Coinbase',
    url: 'https://api.coinbase.com/v2/prices/SOL-USD/spot',
    parse: (json) => {
      const data = asRecord(asRecord(json)?.data)
      const amount = Number(data?.amount)
      return Number.isFinite(amount) ? amount : null
    }
  }
]

/**
 * Cached live SOL/USD price.
 *
 * The price is fetched from public spot-price APIs and cached for
 * {@link CACHE_TTL_MS}; concurrent callers share one in-flight request. When a
 * refresh fails, the last known quote is served for up to {@link STALE_MAX_MS}
 * — beyond that the service returns `null`, and callers must leave USD fields
 * empty rather than display values derived from a dead quote.
 */
export class SolPriceService {
  private cache: { price: number; fetchedAt: number } | null = null
  private inflight: Promise<number | null> | null = null

  /** Current SOL/USD price, or null when no trustworthy quote is available. */
  async getPriceUsd(now = Date.now()): Promise<number | null> {
    if (this.cache && now - this.cache.fetchedAt < CACHE_TTL_MS) {
      return this.cache.price
    }
    if (!this.inflight) {
      this.inflight = this.fetchFresh().finally(() => {
        this.inflight = null
      })
    }
    const fresh = await this.inflight
    if (fresh != null) return fresh
    if (this.cache && now - this.cache.fetchedAt < STALE_MAX_MS) {
      return this.cache.price
    }
    return null
  }

  private async fetchFresh(): Promise<number | null> {
    for (const source of SOURCES) {
      try {
        const response = await fetch(source.url, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
        })
        if (!response.ok) {
          log.warn(`${source.name} responded ${response.status}`)
          continue
        }
        const price = source.parse(await response.json())
        if (price != null && Number.isFinite(price) && price > 0) {
          this.cache = { price, fetchedAt: Date.now() }
          log.debug(`SOL/USD refreshed from ${source.name}`, { price })
          return price
        }
        log.warn(`${source.name} returned an unusable payload`)
      } catch (error) {
        log.warn(`${source.name} price fetch failed`, error)
      }
    }
    return null
  }
}

export const solPriceService = new SolPriceService()
