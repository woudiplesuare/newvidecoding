import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))

/**
 * Bundle the production Pump.fun decoder (TypeScript, main-process code) into
 * a temporary ESM module and import it, so smoke tests exercise the exact
 * source that ships in the app.
 */
export async function loadDecoder() {
  // Emit inside the project so the externalised @solana/web3.js import
  // resolves against the project's node_modules.
  const outDir = join(root, '.cache', 'smoke')
  mkdirSync(outDir, { recursive: true })
  const outfile = join(outDir, 'pumpfun.decoder.mjs')
  await build({
    entryPoints: [join(root, 'src/main/engines/blockchain/pumpfun.decoder.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['@solana/web3.js'],
    outfile
  })
  return import(pathToFileURL(outfile).href)
}

/**
 * Bundle the production creator-stats aggregation (TypeScript, main-process
 * code) so smoke tests run the exact SQL that ships in the app. `drizzle-orm`
 * stays external so the test and the bundle share one module instance.
 */
export async function loadCreatorStats() {
  const outDir = join(root, '.cache', 'smoke')
  mkdirSync(outDir, { recursive: true })
  const outfile = join(outDir, 'creator-stats.mjs')
  await build({
    entryPoints: [join(root, 'src/main/repositories/creator-stats.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['better-sqlite3', 'drizzle-orm', 'drizzle-orm/*'],
    tsconfig: join(root, 'tsconfig.node.json'),
    outfile
  })
  return import(pathToFileURL(outfile).href)
}

/**
 * Load a better-sqlite3 build that matches the *current Node.js* ABI.
 *
 * The repo's postinstall (`electron-builder install-app-deps`) rebuilds the
 * root better-sqlite3 against Electron's ABI, so requiring it from plain Node
 * fails with ERR_DLOPEN_FAILED. Smoke tests therefore keep a private Node-ABI
 * copy under `.cache/smoke-deps`, installed on first run (needs network once).
 */
export function loadNodeBetterSqlite3() {
  const require = createRequire(import.meta.url)
  const probe = (load) => {
    const Database = load()
    new Database(':memory:').close() // force the native binding to load
    return Database
  }

  try {
    return probe(() => require('better-sqlite3'))
  } catch {
    // Root copy targets Electron's ABI — fall back to the private copy.
  }

  const prefix = join(root, '.cache', 'smoke-deps')
  const requireFromCache = createRequire(join(prefix, '_resolve.js'))
  try {
    return probe(() => requireFromCache('better-sqlite3'))
  } catch {
    // Not installed yet (or built for an older Node) — (re)install below.
  }

  const { version } = require('better-sqlite3/package.json')
  mkdirSync(prefix, { recursive: true })
  console.log(`Installing Node-ABI better-sqlite3@${version} into .cache/smoke-deps…`)
  execSync(`npm install --prefix "${prefix}" --no-save --no-audit --no-fund better-sqlite3@${version}`, {
    cwd: root,
    stdio: 'inherit'
  })
  return probe(() => requireFromCache('better-sqlite3'))
}
