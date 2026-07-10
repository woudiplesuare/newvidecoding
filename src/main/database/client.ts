import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { createLogger } from '@main/lib/logger'
import { getDatabasePath } from '@main/lib/paths'
import { schema } from './schema'

const log = createLogger('Database')

export type AppDatabase = BetterSQLite3Database<typeof schema>

let sqlite: Database.Database | null = null
let db: AppDatabase | null = null

/**
 * Open (or reuse) the singleton SQLite connection and wrap it with Drizzle.
 *
 * PRAGMAs are tuned for a desktop workload:
 *  - `journal_mode = WAL` for concurrent reads while writing.
 *  - `foreign_keys = ON` so `onDelete` cascades are enforced.
 *  - `synchronous = NORMAL` — safe with WAL and much faster than FULL.
 */
export function initDatabase(): AppDatabase {
  if (db) return db

  const path = getDatabasePath()
  log.info('Opening SQLite database', { path })

  sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('synchronous = NORMAL')

  db = drizzle(sqlite, { schema })
  return db
}

/** Access the initialised database, throwing if `initDatabase` was not called. */
export function getDatabase(): AppDatabase {
  if (!db) {
    throw new Error('Database has not been initialised. Call initDatabase() first.')
  }
  return db
}

/** Underlying better-sqlite3 handle (needed by the migrator). */
export function getRawConnection(): Database.Database {
  if (!sqlite) {
    throw new Error('Database has not been initialised. Call initDatabase() first.')
  }
  return sqlite
}

/** Gracefully close the connection on app quit. */
export function closeDatabase(): void {
  if (sqlite) {
    log.info('Closing SQLite database')
    sqlite.close()
    sqlite = null
    db = null
  }
}
