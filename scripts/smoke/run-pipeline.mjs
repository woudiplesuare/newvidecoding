/**
 * Launcher for the pipeline smoke test.
 *
 * `better-sqlite3` is compiled against Electron's Node ABI (via
 * `electron-builder install-app-deps`), so the pipeline test must run inside
 * Electron's bundled Node — `ELECTRON_RUN_AS_NODE=1` gives us exactly that
 * without opening any window. This also means the smoke test exercises the
 * same runtime the app ships with.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
// In a plain Node context, require('electron') resolves to the binary path.
const electronBinary = require('electron')

const script = fileURLToPath(new URL('./pipeline.smoke.mjs', import.meta.url))
const result = spawnSync(electronBinary, [script], {
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
})
process.exit(result.status ?? 1)
