import { registerDeveloperHandlers } from './developers.ipc'
import { registerTagHandlers } from './tags.ipc'
import { registerLaunchHandlers } from './launches.ipc'
import { registerCreatorHandlers } from './creators.ipc'
import { registerNotificationHandlers } from './notifications.ipc'
import { registerStatisticsHandlers } from './statistics.ipc'
import { registerSettingsHandlers } from './settings.ipc'
import { registerHistoryHandlers } from './history.ipc'
import { registerSystemHandlers } from './system.ipc'
import { createLogger } from '@main/lib/logger'

const log = createLogger('IPC')

/** Register every IPC handler. Called once during main-process bootstrap. */
export function registerIpcHandlers(): void {
  registerDeveloperHandlers()
  registerTagHandlers()
  registerLaunchHandlers()
  registerCreatorHandlers()
  registerNotificationHandlers()
  registerStatisticsHandlers()
  registerSettingsHandlers()
  registerHistoryHandlers()
  registerSystemHandlers()
  log.info('IPC handlers registered')
}
