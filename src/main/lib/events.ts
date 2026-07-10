import { BrowserWindow } from 'electron'

/**
 * Fan-out helper for main → renderer push events. Any window currently open
 * receives the payload on the given channel. Renderer code subscribes via
 * `window.api.events.*` (see the preload script).
 *
 * Kept deliberately tiny and dependency-free so services can emit without
 * knowing anything about window management.
 */
export function broadcast(channel: string, payload?: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(channel, payload)
    }
  }
}
