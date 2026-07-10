import { create } from 'zustand'
import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'
import { api } from '@renderer/lib/api'

interface SettingsState {
  settings: AppSettings
  loading: boolean
  error: string | null
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null })
    try {
      const settings = await api.settings.getAll()
      set({ settings, loading: false })
      applyTheme(settings.theme)
    } catch (error) {
      set({ error: (error as Error).message, loading: false })
    }
  },

  update: async (patch) => {
    // Optimistic update for snappy UI, reconciled with the server response.
    const previous = get().settings
    set({ settings: { ...previous, ...patch } })
    if (patch.theme) applyTheme(patch.theme)
    try {
      const settings = await api.settings.update(patch)
      set({ settings })
      applyTheme(settings.theme)
    } catch (error) {
      set({ settings: previous, error: (error as Error).message })
      applyTheme(previous.theme)
    }
  }
}))

/** Reflect the chosen theme onto <html data-theme="…">. */
function applyTheme(theme: AppSettings['theme']): void {
  document.documentElement.setAttribute('data-theme', theme)
}
