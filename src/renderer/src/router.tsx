import { createHashRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@renderer/components/layout/AppLayout'
import { DashboardPage } from '@renderer/pages/Dashboard'
import { DevelopersPage } from '@renderer/pages/Developers'
import { LaunchesPage } from '@renderer/pages/Launches'
import { NotificationsPage } from '@renderer/pages/Notifications'
import { StatisticsPage } from '@renderer/pages/Statistics'
import { SettingsPage } from '@renderer/pages/Settings'

/**
 * Hash-based router. Hash routing is used because the renderer is loaded from a
 * `file://` URL in production, where the History API (BrowserRouter) cannot
 * resolve deep paths.
 */
export const router = createHashRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'developers', element: <DevelopersPage /> },
      { path: 'launches', element: <LaunchesPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'statistics', element: <StatisticsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
])
