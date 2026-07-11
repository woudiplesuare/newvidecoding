import { app, shell, BrowserWindow } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'

// The main bundle is emitted as ESM (package.json `type: module`), where the
// CJS `__dirname` global does not exist — derive it from the module URL.
const __dirname = dirname(fileURLToPath(import.meta.url))
import { APP_NAME } from '@shared/constants'
import { closeDatabase, initDatabase, runMigrations, seedDatabaseIfEmpty } from './database'
import { registerIpcHandlers } from './ipc'
import { settingsService } from './services'
import { historyRepository } from './repositories'
import { engineRegistry } from './engines'
import { createLogger } from './lib/logger'

const log = createLogger('Main')

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: APP_NAME,
    backgroundColor: '#0a0e14',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Load the renderer: dev server URL in development, built file in production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** One-time application bootstrap: IPC, database, migrations, seed, engines. */
async function bootstrap(): Promise<void> {
  // Register IPC handlers first and unconditionally. Handlers resolve their
  // database/service dependencies lazily (only when invoked), and the renderer
  // window is created after bootstrap resolves, so there is no race. Doing this
  // up-front guarantees the renderer never sees a "No handler registered" error
  // even if a later bootstrap step (migrations, seed, …) throws.
  registerIpcHandlers()

  initDatabase()
  runMigrations()
  settingsService.ensureDefaults()
  seedDatabaseIfEmpty()

  historyRepository.append({
    action: 'system.startup',
    entityType: 'system',
    message: `${APP_NAME} started`
  })

  await engineRegistry.startAll()
  log.info('Bootstrap complete')
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('win.voidpop.cryptoalphaintelligence')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  try {
    await bootstrap()
  } catch (error) {
    log.error('Fatal bootstrap error', error)
  }

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', async () => {
  await engineRegistry.stopAll()
  closeDatabase()
})
