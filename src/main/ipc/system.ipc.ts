import { app } from 'electron'
import { IPC } from '@shared/types'
import { handle } from './handler'

export function registerSystemHandlers(): void {
  handle(IPC.system.version, () => ({
    app: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  }))
}
