import { getDatabase, type AppDatabase } from '@main/database/client'

/**
 * Thin base class shared by all repositories. It lazily resolves the Drizzle
 * database handle so repositories can be instantiated at module load time while
 * the connection is opened later during app bootstrap.
 */
export abstract class BaseRepository {
  protected get db(): AppDatabase {
    return getDatabase()
  }

  /** Current epoch-millisecond timestamp — the app-wide time unit. */
  protected now(): number {
    return Date.now()
  }

  /** Safely serialise arbitrary metadata to a JSON string column. */
  protected serialize(value: unknown): string {
    return JSON.stringify(value ?? null)
  }

  /** Safely parse a JSON string column, returning `null` on malformed input. */
  protected parse<T>(value: string | null): T | null {
    if (value == null) return null
    try {
      return JSON.parse(value) as T
    } catch {
      return null
    }
  }
}
