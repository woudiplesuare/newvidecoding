import { IPC } from '@shared/types'
import { historyRepository } from '@main/repositories'
import { handle } from './handler'

export function registerHistoryHandlers(): void {
  handle(IPC.history.list, (_e, limit?: number) => historyRepository.findRecent(limit))
}
