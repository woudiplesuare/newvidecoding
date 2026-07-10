import { IPC } from '@shared/types'
import type { AppSettings } from '@shared/types'
import { settingsService } from '@main/services'
import { handle } from './handler'

export function registerSettingsHandlers(): void {
  handle(IPC.settings.getAll, () => settingsService.getAll())
  handle(IPC.settings.update, (_e, patch: Partial<AppSettings>) => settingsService.update(patch))
}
