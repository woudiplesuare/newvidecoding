import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { createLogger } from '@main/lib/logger'
import { getMigrationsPath } from '@main/lib/paths'
import { getDatabase } from './client'

const log = createLogger('Migrator')

/**
 * Apply any pending SQL migrations. Drizzle tracks applied migrations in an
 * internal `__drizzle_migrations` table, so this is idempotent and safe to run
 * on every launch.
 */
export function runMigrations(): void {
  const migrationsFolder = getMigrationsPath()
  log.info('Applying migrations', { migrationsFolder })
  try {
    migrate(getDatabase(), { migrationsFolder })
    log.info('Migrations up to date')
  } catch (error) {
    log.error('Migration failed', error)
    throw error
  }
}
