import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { useSettingsStore } from './store/useSettingsStore'
import { useNotificationStore } from './store/useNotificationStore'

/**
 * Root component. Kicks off cross-cutting initial loads (settings for theme,
 * notifications for the sidebar badge) then hands off to the router.
 */
export function App() {
  const loadSettings = useSettingsStore((s) => s.load)
  const loadNotifications = useNotificationStore((s) => s.load)

  useEffect(() => {
    loadSettings()
    loadNotifications()
  }, [loadSettings, loadNotifications])

  return <RouterProvider router={router} />
}
