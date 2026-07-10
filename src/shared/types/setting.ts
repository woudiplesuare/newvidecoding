/**
 * A key/value application setting. Values are stored as JSON strings in SQLite
 * and parsed on read so any serialisable value can be persisted.
 */
export interface Setting<T = unknown> {
  key: string
  value: T
  updatedAt: number
}

/** Strongly typed shape of the settings the app knows about. */
export interface AppSettings {
  theme: 'dark' | 'midnight' | 'matrix'
  enableDesktopNotifications: boolean
  minimizeToTray: boolean
  monitoringPollIntervalMs: number
  defaultChain: string
  alphaScoreThreshold: number
  /**
   * Helius API key. When set, the Solana provider connects to Helius RPC by
   * default (`https://mainnet.helius-rpc.com/?api-key=…`).
   */
  heliusApiKey: string
  /**
   * Custom Solana RPC HTTP endpoint (e.g. a QuickNode or any standard Solana
   * RPC URL). Used when no Helius key is set. Empty falls back to the public
   * mainnet-beta endpoint.
   */
  solanaRpcUrl: string
  /**
   * When true the monitoring engine uses the built-in simulation provider to
   * generate synthetic launches instead of connecting to the real blockchain.
   * Off by default — the MVP monitors real Pump.fun activity.
   */
  simulationEnabled: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  enableDesktopNotifications: true,
  minimizeToTray: false,
  monitoringPollIntervalMs: 15_000,
  defaultChain: 'solana',
  alphaScoreThreshold: 70,
  heliusApiKey: '',
  solanaRpcUrl: '',
  simulationEnabled: false
}
