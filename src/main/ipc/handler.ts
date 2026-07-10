import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcResult } from '@shared/types'
import { createLogger } from '@main/lib/logger'

const log = createLogger('IPC')

/**
 * Register a typed `ipcMain.handle` that always resolves to an `IpcResult`
 * envelope. Errors thrown by the handler are caught and returned as
 * `{ ok: false, error }` so the renderer never sees an unhandled rejection and
 * error messages stay user-presentable.
 */
export function handle<TArgs extends unknown[], TResult>(
  channel: string,
  fn: (event: IpcMainInvokeEvent, ...args: TArgs) => TResult | Promise<TResult>
): void {
  ipcMain.handle(channel, async (event, ...args): Promise<IpcResult<TResult>> => {
    try {
      const data = await fn(event, ...(args as TArgs))
      return { ok: true, data }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error'
      log.error(`Handler failed: ${channel}`, error)
      return { ok: false, error: message }
    }
  })
}
