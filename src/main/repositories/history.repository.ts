import { desc } from 'drizzle-orm'
import type { CreateHistoryInput, HistoryAction, HistoryEntry } from '@shared/types'
import { history, type HistoryRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

export class HistoryRepository extends BaseRepository {
  private mapRow(row: HistoryRow): HistoryEntry {
    return {
      id: row.id,
      action: row.action as HistoryAction,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: this.parse<Record<string, unknown>>(row.metadata),
      message: row.message,
      createdAt: row.createdAt
    }
  }

  findRecent(limit = 100): HistoryEntry[] {
    return this.db
      .select()
      .from(history)
      .orderBy(desc(history.createdAt))
      .limit(limit)
      .all()
      .map((row) => this.mapRow(row))
  }

  append(input: CreateHistoryInput): HistoryEntry {
    const row = this.db
      .insert(history)
      .values({
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        metadata: input.metadata ? this.serialize(input.metadata) : null,
        message: input.message,
        createdAt: this.now()
      })
      .returning()
      .get()
    return this.mapRow(row)
  }
}

export const historyRepository = new HistoryRepository()
