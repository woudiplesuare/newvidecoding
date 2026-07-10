import { app } from 'electron'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { is } from '@electron-toolkit/utils'
import { DATABASE_FILE_NAME } from '@shared/constants'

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
 * Locate the folder containing generated Drizzle migrations. In development the
 * migrations sit at the project root; when packaged they are copied into the
 * app's resources directory (see `electron-builder.yml`).
 */
export function getMigrationsPath(): string {
  if (is.dev) {
    return join(app.getAppPath(), 'drizzle')
  }
  const packaged = join(process.resourcesPath, 'drizzle')
  if (existsSync(packaged)) {
    return packaged
  }
  // Fallback for `electron-vite preview` where resources are not repackaged.
  return join(app.getAppPath(), 'drizzle')
}
