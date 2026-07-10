import { defineConfig } from 'drizzle-kit'

/**
 * Drizzle Kit configuration.
 *
 * Migrations are generated from the single source of truth schema at
 * `src/main/database/schema.ts` and emitted to the `drizzle/` directory. At
 * runtime the Electron main process applies these migrations against a SQLite
 * database stored in the OS user-data directory (see `src/main/database`).
 */
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/main/database/schema.ts',
  out: './drizzle',
  strict: true,
  verbose: true
})
