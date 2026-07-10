import { eq } from 'drizzle-orm'
import type { CreateTagInput, Tag, UpdateTagInput } from '@shared/types'
import { tags, type TagRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

function mapRow(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.createdAt
  }
}

export class TagRepository extends BaseRepository {
  findAll(): Tag[] {
    return this.db.select().from(tags).orderBy(tags.name).all().map(mapRow)
  }

  findById(id: number): Tag | null {
    const row = this.db.select().from(tags).where(eq(tags.id, id)).get()
    return row ? mapRow(row) : null
  }

  findByName(name: string): Tag | null {
    const row = this.db.select().from(tags).where(eq(tags.name, name)).get()
    return row ? mapRow(row) : null
  }

  create(input: CreateTagInput): Tag {
    const row = this.db
      .insert(tags)
      .values({
        name: input.name,
        color: input.color ?? 'brand',
        createdAt: this.now()
      })
      .returning()
      .get()
    return mapRow(row)
  }

  update(id: number, input: UpdateTagInput): Tag | null {
    const patch: Partial<TagRow> = {}
    if (input.name !== undefined) patch.name = input.name
    if (input.color !== undefined) patch.color = input.color
    if (Object.keys(patch).length === 0) return this.findById(id)

    const row = this.db.update(tags).set(patch).where(eq(tags.id, id)).returning().get()
    return row ? mapRow(row) : null
  }

  remove(id: number): void {
    this.db.delete(tags).where(eq(tags.id, id)).run()
  }
}

export const tagRepository = new TagRepository()
