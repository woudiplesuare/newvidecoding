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
   * When true the monitoring engine uses the built-in simulation provider to
   * generate synthetic launches instead of the live Pump.fun feed. Useful for
   * demos and offline development; Live mode is the production default.
   */
  simulationEnabled: boolean
  /**
   * Solana JSON-RPC endpoint used by the live Pump.fun provider. The matching
   * WebSocket endpoint is derived automatically (https → wss). Any standard
   * mainnet RPC works; a dedicated provider (Helius, Triton, QuickNode…) is
   * strongly recommended over the rate-limited public endpoint.
   */
  solanaRpcUrl: string
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  enableDesktopNotifications: true,
  minimizeToTray: false,
  monitoringPollIntervalMs: 15_000,
  defaultChain: 'solana',
  alphaScoreThreshold: 70,
  simulationEnabled: false,
  solanaRpcUrl: 'https://api.mainnet-beta.solana.com'
}
