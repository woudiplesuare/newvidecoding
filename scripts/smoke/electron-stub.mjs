/**
 * Minimal Electron stand-in so main-process modules can run under plain Node
 * for the pipeline smoke test. Only the surface actually touched by the
 * database/service layer is implemented.
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// SMOKE_USER_DATA lets local tooling point the pipeline at a specific
// database (e.g. to seed a dev instance); default is an isolated temp dir.
const userData = process.env.SMOKE_USER_DATA ?? mkdtempSync(join(tmpdir(), 'cai-pipeline-smoke-'))

export const app = {
  isPackaged: false,
  getPath: () => userData,
  getAppPath: () => process.cwd(),
  getVersion: () => '0.0.0-smoke',
  getName: () => 'crypto-alpha-intelligence-smoke'
}

export class BrowserWindow {
  static getAllWindows() {
    return []
  }
}

export class Notification {
  static isSupported() {
    return false
  }
  show() {}
  on() {}
}

export const shell = {
  openExternal: async () => {}
}

export const ipcMain = {
  handle: () => {}
}

export const session = {}

export default { app, BrowserWindow, Notification, shell, ipcMain, session }
