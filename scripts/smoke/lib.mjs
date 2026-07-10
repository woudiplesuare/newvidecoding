import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'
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
