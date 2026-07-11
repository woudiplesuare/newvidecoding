import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IPC, type IpcResult, type RendererApi } from '@shared/types'

/**
 * Invoke an IPC channel and unwrap the `IpcResult` envelope, throwing a normal
 * `Error` on failure so renderer code can use plain try/catch.
 */
async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>
  if (!result.ok) {
    throw new Error(result.error)
  }
  return result.data
}

/** Subscribe to a one-way push channel; returns an unsubscribe function. */
function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: RendererApi = {
  developers: {
    list: (query) => invoke(IPC.developers.list, query),
    get: (id) => invoke(IPC.developers.get, id),
    create: (input) => invoke(IPC.developers.create, input),
    update: (id, input) => invoke(IPC.developers.update, id, input),
    remove: (id) => invoke(IPC.developers.remove, id),
    setMonitoring: (id, enabled) => invoke(IPC.developers.setMonitoring, id, enabled)
  },
  tags: {
    list: () => invoke(IPC.tags.list),
    create: (input) => invoke(IPC.tags.create, input),
    update: (id, input) => invoke(IPC.tags.update, id, input),
    remove: (id) => invoke(IPC.tags.remove, id)
  },
  launches: {
    list: (limit) => invoke(IPC.launches.list, limit),
    refreshMarket: (id) => invoke(IPC.launches.refreshMarket, id)
  },
  creators: {
    stats: (address, chain) => invoke(IPC.creators.stats, address, chain),
    launches: (address, chain, limit) => invoke(IPC.creators.launches, address, chain, limit)
  },
  notifications: {
    list: (query) => invoke(IPC.notifications.list, query),
    create: (input) => invoke(IPC.notifications.create, input),
    markRead: (id) => invoke(IPC.notifications.markRead, id),
    markAllRead: () => invoke(IPC.notifications.markAllRead),
    remove: (id) => invoke(IPC.notifications.remove, id)
  },
  statistics: {
    dashboard: () => invoke(IPC.statistics.dashboard),
    series: (metric) => invoke(IPC.statistics.series, metric)
  },
  settings: {
    getAll: () => invoke(IPC.settings.getAll),
    update: (patch) => invoke(IPC.settings.update, patch)
  },
  history: {
    list: (limit) => invoke(IPC.history.list, limit)
  },
  system: {
    version: () => invoke(IPC.system.version),
    openExternal: (url) => invoke(IPC.system.openExternal, url)
  },
  events: {
    onLaunch: (callback) => subscribe(IPC.events.launch, callback),
    onLaunchesUpdated: (callback) => subscribe(IPC.events.launchesUpdated, callback),
    onNotification: (callback) => subscribe(IPC.events.notification, callback),
    onChange: (callback) => subscribe(IPC.events.change, () => callback())
  }
}

// Only expose through the context bridge when context isolation is enabled.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-expect-error — fallback for the (disabled) non-isolated case.
  window.electron = electronAPI
  // @ts-expect-error — fallback for the (disabled) non-isolated case.
  window.api = api
}
