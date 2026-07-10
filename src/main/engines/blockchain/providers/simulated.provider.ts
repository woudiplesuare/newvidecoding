import type { Chain } from '@shared/constants'
import { createLogger } from '@main/lib/logger'
import type { ChainProvider, DetectedLaunchEvent, WatchTarget } from '../provider.types'

const log = createLogger('SimulatedProvider')

/** Whimsical meme-coin name/symbol pairs used to fabricate believable launches. */
const MEME_POOL: Array<{ name: string; symbol: string }> = [
  { name: 'Wojak Intelligence', symbol: 'WOJAK' },
  { name: 'Based Pepe', symbol: 'BPEPE' },
  { name: 'Gigachad Finance', symbol: 'GIGA' },
  { name: 'Doge Reborn', symbol: 'DOGE2' },
  { name: 'Turbo Cat', symbol: 'TURBO' },
  { name: 'Moon Rocket', symbol: 'MOON' },
  { name: 'Alpha Frog', symbol: 'AFROG' },
  { name: 'Degen Ape', symbol: 'DAPE' },
  { name: 'Solana Shiba', symbol: 'SSHIB' },
  { name: 'Chad Coin', symbol: 'CHAD' }
]

function randomHex(length: number): string {
  const chars = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

function fakeTokenAddress(chain: Chain): string {
  // EVM chains use 0x + 40 hex; Solana uses a base58-ish 44-char string.
  if (chain === 'solana') {
    const base58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
    let out = ''
    for (let i = 0; i < 44; i++) out += base58[Math.floor(Math.random() * base58.length)]
    return out
  }
  return `0x${randomHex(40)}`
}

/**
 * A deterministic-enough fake provider that fabricates launches for monitored
 * developers. It exists so the whole detection → persistence → notification →
 * UI pipeline is observable and testable before real RPC providers land.
 *
 * Behaviour:
 *  - On the very first poll it guarantees at least one launch (so the feature is
 *    immediately visible on startup).
 *  - Thereafter each target independently launches with probability `rate`.
 */
export class SimulatedChainProvider implements ChainProvider {
  readonly name = 'SimulatedChainProvider'
  private firstPoll = true

  constructor(private readonly rate = 0.4) {}

  supports(): boolean {
    return true
  }

  async start(): Promise<void> {
    this.firstPoll = true
    log.info('Simulated provider started')
  }

  async stop(): Promise<void> {
    log.info('Simulated provider stopped')
  }

  async poll(targets: WatchTarget[]): Promise<DetectedLaunchEvent[]> {
    if (targets.length === 0) return []

    const events: DetectedLaunchEvent[] = []
    for (const target of targets) {
      const shouldLaunch = Math.random() < this.rate
      if (!shouldLaunch) continue
      events.push(this.fabricate(target))
    }

    // Guarantee the first poll yields something so the pipeline is visible.
    if (this.firstPoll && events.length === 0) {
      const target = targets[Math.floor(Math.random() * targets.length)]
      events.push(this.fabricate(target))
    }
    this.firstPoll = false

    return events
  }

  private fabricate(target: WatchTarget): DetectedLaunchEvent {
    const meme = MEME_POOL[Math.floor(Math.random() * MEME_POOL.length)]
    const marketCap = Math.round(20_000 + Math.random() * 4_000_000)
    return {
      chain: target.chain,
      developerId: target.developerId,
      developerName: target.developerName,
      developerAddress: target.address,
      tokenAddress: fakeTokenAddress(target.chain),
      name: meme.name,
      symbol: meme.symbol,
      alphaScore: Math.round(45 + Math.random() * 50),
      marketCapUsd: marketCap,
      liquidityUsd: Math.round(marketCap * (0.05 + Math.random() * 0.15)),
      timestamp: Date.now(),
      signature: `sim-${randomHex(32)}`
    }
  }
}
