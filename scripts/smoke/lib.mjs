import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))

/**
 * Bundle a production TypeScript module (main-process code) into a temporary
 * ESM module and import it, so smoke tests exercise the exact source that
 * ships in the app.
 */
export async function loadModule(relativeEntry, options = {}) {
  // Emit inside the project so externalised imports (e.g. @solana/web3.js)
  // resolve against the project's node_modules.
  const outDir = join(root, '.cache', 'smoke')
  mkdirSync(outDir, { recursive: true })
  const outfile = join(outDir, basename(relativeEntry).replace(/\.ts$/, '.mjs'))
  await build({
    entryPoints: [join(root, relativeEntry)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    tsconfig: join(root, 'tsconfig.node.json'),
    external: ['@solana/web3.js', ...(options.external ?? [])],
    alias: options.alias ?? {},
    banner: {
      // Some bundled CJS deps (better-sqlite3 loader chain) expect `require`.
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);"
    },
    outfile
  })
  return import(pathToFileURL(outfile).href)
}

/** Bundle + import the production Pump.fun create-event decoder. */
export async function loadDecoder() {
  return loadModule('src/main/engines/blockchain/pumpfun.decoder.ts')
}

/** Bundle + import the production bonding-curve decoder. */
export async function loadCurveDecoder() {
  return loadModule('src/main/engines/blockchain/bondingcurve.decoder.ts')
}

/** Bundle + import the production deterministic score model. */
export async function loadScoreModel() {
  return loadModule('src/main/engines/alpha-score/score.model.ts')
}
