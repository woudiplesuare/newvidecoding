import { app } from 'electron'
import { dirname, join } from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DATABASE_FILE_NAME } from '@shared/constants'

// The main bundle is ESM (`type: module`), where the CJS `__dirname` global
// does not exist — derive it from the module URL instead.
const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * Centralised filesystem path resolution for the main process.
 *
 * The database lives in the OS-specific user-data directory (e.g.
 * `%APPDATA%/Crypto Alpha Intelligence` on Windows) so it survives app updates
 * and never collides with the packaged application bundle.
 */

export function getDatabasePath(): string {
  return join(app.getPath('userData'), DATABASE_FILE_NAME)
}

/**
 * Locate the folder containing generated Drizzle migrations.
 *
 * The folder can live in several places depending on how the app is launched:
 *  - packaged: copied into `resources/drizzle` via electron-builder
 *    `extraResources`.
 *  - built output (electron-vite dev / preview / plain build): copied next to
 *    the compiled main process at `out/main/drizzle` by the build step in
 *    `electron.vite.config.ts`, so `__dirname/drizzle` resolves.
 *  - source checkout: the project-root `drizzle/` folder.
 *
 * We probe each candidate and return the first that actually contains a
 * `meta/_journal.json` — the file the Drizzle migrator requires. Returning a
 * folder that is missing the journal would make migrations (and therefore the
 * entire bootstrap) fail, which previously prevented the IPC handlers from ever
 * being registered. If none match we fall back to the last candidate so the
 * thrown error still names a plausible path.
 */
export function getMigrationsPath(): string {
  const candidates = [
    join(__dirname, 'drizzle'),
    join(process.resourcesPath, 'drizzle'),
    join(app.getAppPath(), 'drizzle'),
    join(app.getAppPath(), 'out', 'main', 'drizzle')
  ]
  const resolved = candidates.find((dir) => existsSync(join(dir, 'meta', '_journal.json')))
  return resolved ?? candidates[candidates.length - 1]
}
