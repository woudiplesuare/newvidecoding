import { useSettingsStore } from '@renderer/store/useSettingsStore'
import type { AppSettings } from '@shared/types'

/**
 * Convenience hook for reading and switching the active theme. The heavy lifting
 * (persisting to SQLite, applying the `data-theme` attribute) lives in the
 * settings store; this just exposes an ergonomic tuple.
 */
export function useTheme(): [AppSettings['theme'], (theme: AppSettings['theme']) => void] {
  const theme = useSettingsStore((s) => s.settings.theme)
  const update = useSettingsStore((s) => s.update)
  return [theme, (next) => update({ theme: next })]
}
