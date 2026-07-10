import { eq } from 'drizzle-orm'
import { settings } from '@main/database/schema'
import { BaseRepository } from './base.repository'

/**
 * Key/value settings store. Values are JSON-encoded so any serialisable type can
 * be persisted; callers get back the parsed value.
 */
export class SettingRepository extends BaseRepository {
  getAll(): Record<string, unknown> {
    const rows = this.db.select().from(settings).all()
    const result: Record<string, unknown> = {}
    for (const row of rows) {
      result[row.key] = this.parse(row.value)
    }
    return result
  }

  get<T>(key: string): T | null {
    const row = this.db.select().from(settings).where(eq(settings.key, key)).get()
    return row ? this.parse<T>(row.value) : null
  }

  /** Upsert a single key. */
  set<T>(key: string, value: T): void {
    this.db
      .insert(settings)
      .values({ key, value: this.serialize(value), updatedAt: this.now() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: this.serialize(value), updatedAt: this.now() }
      })
      .run()
  }

  /** Upsert many keys in a single transaction. */
  setMany(patch: Record<string, unknown>): void {
    this.db.transaction((tx) => {
      const ts = this.now()
      for (const [key, value] of Object.entries(patch)) {
        tx.insert(settings)
          .values({ key, value: this.serialize(value), updatedAt: ts })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value: this.serialize(value), updatedAt: ts }
          })
          .run()
      }
    })
  }
}

export const settingRepository = new SettingRepository()
