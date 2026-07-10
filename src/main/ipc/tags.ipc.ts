import { IPC } from '@shared/types'
import type { CreateTagInput, UpdateTagInput } from '@shared/types'
import { tagRepository } from '@main/repositories'
import { handle } from './handler'

export function registerTagHandlers(): void {
  handle(IPC.tags.list, () => tagRepository.findAll())
  handle(IPC.tags.create, (_e, input: CreateTagInput) => {
    const name = input.name?.trim()
    if (!name) throw new Error('Tag name is required.')
    const existing = tagRepository.findByName(name)
    if (existing) throw new Error(`A tag named "${name}" already exists.`)
    return tagRepository.create({ ...input, name })
  })
  handle(IPC.tags.update, (_e, id: number, input: UpdateTagInput) => tagRepository.update(id, input))
  handle(IPC.tags.remove, (_e, id: number) => tagRepository.remove(id))
}
