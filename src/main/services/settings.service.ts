import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'
import { settingRepository } from '@main/repositories'
import { historyRepository } from '@main/repositories'
import { createLogger } from '@main/lib/logger'

const log = createLogger('SettingsService')

/**
 * Wraps the key/value setting repository with a strongly typed facade backed by
 * `DEFAULT_SETTINGS`. Unknown/legacy keys are ignored and missing keys fall back
 * to their defaults, so the app always sees a complete `AppSettings` object.
 */
type SettingsListener = (settings: AppSettings, patch: Partial<AppSettings>) => void

export class SettingsService {
  private readonly listeners = new Set<SettingsListener>()

  /** Subscribe to settings updates. Returns an unsubscribe function. */
  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getAll(): AppSettings {
    const stored = settingRepository.getAll()
    return { ...DEFAULT_SETTINGS, ...pick(stored, Object.keys(DEFAULT_SETTINGS)) } as AppSettings
  }

  update(patch: Partial<AppSettings>): AppSettings {
    const clean = pick(patch, Object.keys(DEFAULT_SETTINGS))
    if (Object.keys(clean).length > 0) {
      settingRepository.setMany(clean)
      historyRepository.append({
        action: 'settings.updated',
        entityType: 'settings',
        metadata: clean,
        message: `Updated settings: ${Object.keys(clean).join(', ')}`
      })
      log.info('Settings updated', clean)
    }
    const next = this.getAll()
    if (Object.keys(clean).length > 0) {
      for (const listener of this.listeners) {
        try {
          listener(next, clean as Partial<AppSettings>)
        } catch (error) {
          log.error('Settings listener threw', error)
        }
      }
    }
    return next
  }

  /** Ensure every default key exists in the store (called during bootstrap). */
  ensureDefaults(): void {
    const stored = settingRepository.getAll()
    const missing: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (!(key in stored)) missing[key] = value
    }
    if (Object.keys(missing).length > 0) {
      settingRepository.setMany(missing)
      log.info('Seeded default settings', Object.keys(missing))
    }
  }
}

function pick<T extends Record<string, unknown>>(source: T, keys: string[]): Partial<T> {
  const out: Partial<T> = {}
  for (const key of keys) {
    if (key in source && source[key] !== undefined) {
      out[key as keyof T] = source[key as keyof T]
    }
  }
  return out
}

export const settingsService = new SettingsService()
