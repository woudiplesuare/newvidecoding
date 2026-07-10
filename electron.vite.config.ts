import { resolve } from 'node:path'
import { cpSync, existsSync } from 'node:fs'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Copy the generated Drizzle migrations next to the compiled main process
 * (`out/main/drizzle`). This lets the migrator resolve them via
 * `__dirname/drizzle` in every run mode (electron-vite dev, preview, and the
 * plain build output). Packaged builds get the same folder independently via
 * electron-builder's `extraResources`.
 */
function copyMigrations(): Plugin {
  return {
    name: 'copy-drizzle-migrations',
    closeBundle() {
      const from = resolve('drizzle')
      const to = resolve('out/main/drizzle')
      if (existsSync(from)) {
        cpSync(from, to, { recursive: true })
      }
    }
  }
}

export default defineConfig({
  main: {
    // @solana/web3.js is bundled (not externalized): its transitive dependency
    // chain (rpc-websockets → uuid) ships ESM files that Electron's Node
    // cannot `require()` at runtime, but Rollup handles them fine at build time.
    plugins: [externalizeDepsPlugin({ exclude: ['@solana/web3.js'] }), copyMigrations()],
    resolve: {
      alias: {
        '@main': resolve('src/main'),
        '@shared': resolve('src/shared')
      }
    },
    build: {
      rollupOptions: {
        // better-sqlite3 is a native module and must not be bundled.
        external: ['better-sqlite3']
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    root: 'src/renderer',
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html')
        }
      }
    }
  }
})
