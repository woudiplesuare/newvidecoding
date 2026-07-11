import { app, shell } from 'electron'
import { IPC } from '@shared/types'
import { isAllowedExternalUrl } from '@shared/links'
import { handle } from './handler'

export function registerSystemHandlers(): void {
  handle(IPC.system.version, () => ({
    app: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  }))

  // Only https URLs pointing at the known trading/explorer hosts may open.
  handle(IPC.system.openExternal, async (_e, url: string) => {
    if (typeof url !== 'string' || !isAllowedExternalUrl(url)) {
      throw new Error('Refusing to open non-whitelisted URL')
    }
    await shell.openExternal(url)
  })
}
