import { IPC } from '@shared/types'
import type {
  CreateDeveloperInput,
  DeveloperQuery,
  UpdateDeveloperInput
} from '@shared/types'
import { developerService } from '@main/services'
import { handle } from './handler'

export function registerDeveloperHandlers(): void {
  handle(IPC.developers.list, (_e, query?: DeveloperQuery) => developerService.list(query))
  handle(IPC.developers.get, (_e, id: number) => developerService.get(id))
  handle(IPC.developers.create, (_e, input: CreateDeveloperInput) => developerService.create(input))
  handle(IPC.developers.update, (_e, id: number, input: UpdateDeveloperInput) =>
    developerService.update(id, input)
  )
  handle(IPC.developers.remove, (_e, id: number) => developerService.remove(id))
  handle(IPC.developers.setMonitoring, (_e, id: number, enabled: boolean) =>
    developerService.setMonitoring(id, enabled)
  )
}
