import { IPC } from '@shared/types'
import { launchService } from '@main/services'
import { handle } from './handler'

export function registerLaunchHandlers(): void {
  handle(IPC.launches.list, (_e, limit?: number) => launchService.list(limit))
  handle(IPC.launches.creators, (_e, limit?: number) => launchService.creators(limit))
}
