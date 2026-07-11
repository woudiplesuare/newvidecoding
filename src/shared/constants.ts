/**
 * Application-wide constants shared between the Electron main process and the
 * renderer. Keep this file free of any Node or DOM specific imports so it can be
 * bundled into both targets.
 */

export const APP_NAME = 'Crypto Alpha Intelligence'
export const APP_ID = 'win.voidpop.cryptoalphaintelligence'

/** Name of the SQLite database file created inside the user-data directory. */
export const DATABASE_FILE_NAME = 'crypto-alpha-intelligence.sqlite'

/** Supported blockchains. Only a subset is wired up during the foundation phase. */
export const CHAINS = ['solana', 'ethereum', 'base', 'bsc'] as const
export type Chain = (typeof CHAINS)[number]

export const CHAIN_LABELS: Record<Chain, string> = {
  solana: 'Solana',
  ethereum: 'Ethereum',
  base: 'Base',
  bsc: 'BNB Chain'
}

/** Developer risk / confidence tiers surfaced across the UI. */
export const DEVELOPER_TIERS = ['unrated', 'watch', 'promising', 'trusted', 'blacklisted'] as const
export type DeveloperTier = (typeof DEVELOPER_TIERS)[number]

export const DEVELOPER_TIER_LABELS: Record<DeveloperTier, string> = {
  unrated: 'Unrated',
  watch: 'Watch',
  promising: 'Promising',
  trusted: 'Trusted',
  blacklisted: 'Blacklisted'
}

/** Notification severities. */
export const NOTIFICATION_LEVELS = ['info', 'success', 'warning', 'critical'] as const
export type NotificationLevel = (typeof NOTIFICATION_LEVELS)[number]

/** Bounds for the proprietary Alpha Score (0-100). */
export const ALPHA_SCORE_MIN = 0
export const ALPHA_SCORE_MAX = 100

/**
 * Serial-deployer heuristics, derived purely from launches we have observed
 * on-chain. Wallets that pump out this many tokens in a short window are token
 * farms whose launches are, in practice, never worth trading.
 */
export const SERIAL_CREATOR_HOUR_THRESHOLD = 3
export const SERIAL_CREATOR_DAY_THRESHOLD = 8

/** Classify a creator wallet as a serial deployer from its observed launch frequency. */
export function isSerialCreator(launchesLastHour: number, launchesLast24h: number): boolean {
  return (
    launchesLastHour >= SERIAL_CREATOR_HOUR_THRESHOLD ||
    launchesLast24h >= SERIAL_CREATOR_DAY_THRESHOLD
  )
}
