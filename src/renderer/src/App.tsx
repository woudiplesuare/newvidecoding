import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { api } from './lib/api'
import { useSettingsStore } from './store/useSettingsStore'
import { useNotificationStore } from './store/useNotificationStore'
import { useLaunchStore } from './store/useLaunchStore'

/**
 * Root component. Kicks off cross-cutting initial loads (settings for theme,
 * notifications for the sidebar badge) and wires up the live push-event
 * subscriptions so the UI reacts to launches detected by the monitoring engine
 * without polling.
 */
export function App() {
  const loadSettings = useSettingsStore((s) => s.load)
  const loadNotifications = useNotificationStore((s) => s.load)
  const prependLaunch = useLaunchStore((s) => s.prepend)

  useEffect(() => {
    loadSettings()
    loadNotifications()

    const unsubscribeLaunch = api.events.onLaunch((launch) => {
      prependLaunch(launch)
    })
    const unsubscribeNotification = api.events.onNotification(() => {
      loadNotifications()
    })

    return () => {
      unsubscribeLaunch()
      unsubscribeNotification()
    }
  }, [loadSettings, loadNotifications, prependLaunch])

  return <RouterProvider router={router} />
}
