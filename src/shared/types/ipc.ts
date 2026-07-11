import type {
  CreateDeveloperInput,
  Developer,
  DeveloperQuery,
  UpdateDeveloperInput
} from './developer'
import type { AppNotification, CreateNotificationInput, NotificationQuery } from './notification'
import type { CreatorStats } from './creator'
import type { DashboardSummary, Statistic } from './statistic'
import type { Launch } from './launch'
import type { AppSettings } from './setting'
import type { HistoryEntry } from './history'
import type { CreateTagInput, Tag, UpdateTagInput } from './tag'

/**
 * Canonical list of IPC channel names. Using a const map (rather than raw
 * strings scattered across the codebase) prevents typos and keeps the main and
 * renderer sides in lock-step.
 */
export const IPC = {
  developers: {
    list: 'developers:list',
    get: 'developers:get',
    create: 'developers:create',
    update: 'developers:update',
    remove: 'developers:remove',
    setMonitoring: 'developers:setMonitoring'
  },
  tags: {
    list: 'tags:list',
    create: 'tags:create',
    update: 'tags:update',
    remove: 'tags:remove'
  },
  launches: {
    list: 'launches:list',
    refreshMarket: 'launches:refreshMarket'
  },
  creators: {
    stats: 'creators:stats',
    launches: 'creators:launches'
  },
  notifications: {
    list: 'notifications:list',
    create: 'notifications:create',
    markRead: 'notifications:markRead',
    markAllRead: 'notifications:markAllRead',
    remove: 'notifications:remove'
  },
  statistics: {
    dashboard: 'statistics:dashboard',
    series: 'statistics:series'
  },
  settings: {
    getAll: 'settings:getAll',
    update: 'settings:update'
  },
  history: {
    list: 'history:list'
  },
  system: {
    version: 'system:version',
    openExternal: 'system:openExternal'
  },
  /**
   * Push channels: the main process emits these to the renderer (one-way). They
   * power the live-updating UI (new launches, new notifications).
   */
  events: {
    launch: 'events:launch',
    launchesUpdated: 'events:launchesUpdated',
    notification: 'events:notification',
    change: 'events:change'
  }
} as const

/** Standard envelope returned by every IPC handler. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

/**
 * The typed API exposed to the renderer via `window.api`. Mirrors the IPC
 * channels above. Every method resolves to the unwrapped data (the preload
 * layer throws on `{ ok: false }`).
 */
export interface RendererApi {
  developers: {
    list(query?: DeveloperQuery): Promise<Developer[]>
    get(id: number): Promise<Developer | null>
    create(input: CreateDeveloperInput): Promise<Developer>
    update(id: number, input: UpdateDeveloperInput): Promise<Developer>
    remove(id: number): Promise<void>
    setMonitoring(id: number, enabled: boolean): Promise<Developer>
  }
  tags: {
    list(): Promise<Tag[]>
    create(input: CreateTagInput): Promise<Tag>
    update(id: number, input: UpdateTagInput): Promise<Tag>
    remove(id: number): Promise<void>
  }
  launches: {
    list(limit?: number): Promise<Launch[]>
    /** Fetch + decode the launch's bonding curve on demand. Returns the updated launch. */
    refreshMarket(id: number): Promise<Launch | null>
  }
  creators: {
    stats(address: string, chain: string): Promise<CreatorStats>
    launches(address: string, chain: string, limit?: number): Promise<Launch[]>
  }
  notifications: {
    list(query?: NotificationQuery): Promise<AppNotification[]>
    create(input: CreateNotificationInput): Promise<AppNotification>
    markRead(id: number): Promise<void>
    markAllRead(): Promise<void>
    remove(id: number): Promise<void>
  }
  statistics: {
    dashboard(): Promise<DashboardSummary>
    series(metric: string): Promise<Statistic[]>
  }
  settings: {
    getAll(): Promise<AppSettings>
    update(patch: Partial<AppSettings>): Promise<AppSettings>
  }
  history: {
    list(limit?: number): Promise<HistoryEntry[]>
  }
  system: {
    version(): Promise<{ app: string; electron: string; node: string; chrome: string }>
    /** Open a whitelisted https URL in the default browser. */
    openExternal(url: string): Promise<void>
  }
  /**
   * Subscriptions to main-process push events. Each returns an unsubscribe
   * function; call it on component unmount to avoid leaks.
   */
  events: {
    onLaunch(callback: (launch: Launch) => void): () => void
    /** Market refreshes for already-listed launches (batched). */
    onLaunchesUpdated(callback: (launches: Launch[]) => void): () => void
    onNotification(callback: (notification: AppNotification) => void): () => void
    onChange(callback: () => void): () => void
  }
}
