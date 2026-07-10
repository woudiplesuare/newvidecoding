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
   * generate synthetic launches. This is a placeholder that makes the pipeline
   * observable until real RPC providers are configured.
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
  simulationEnabled: true
}
