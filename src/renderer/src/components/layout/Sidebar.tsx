import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  Bell,
  ChevronLeft,
  LayoutDashboard,
  LineChart,
  Rocket,
  Settings as SettingsIcon,
  Users
} from 'lucide-react'
import { cn } from '@renderer/lib/cn'
import { useUIStore } from '@renderer/store/useUIStore'
import { useNotificationStore } from '@renderer/store/useNotificationStore'

interface NavItem {
  to: string
  label: string
  icon: React.ReactNode
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/developers', label: 'Developers', icon: <Users size={18} /> },
  { to: '/launches', label: 'Launches', icon: <Rocket size={18} /> },
  { to: '/notifications', label: 'Notifications', icon: <Bell size={18} /> },
  { to: '/statistics', label: 'Statistics', icon: <LineChart size={18} /> },
  { to: '/settings', label: 'Settings', icon: <SettingsIcon size={18} /> }
]

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useUIStore()
  const unreadCount = useNotificationStore((s) => s.unreadCount)

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 64 : 240 }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
      className="flex h-full flex-col border-r border-terminal-border bg-terminal-surface"
    >
      {/* Brand */}
      <div className="drag-region flex h-14 items-center gap-2.5 px-4">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand text-terminal-overlay">
          <Activity size={18} />
        </div>
        {!sidebarCollapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-content-primary">Crypto Alpha</p>
            <p className="truncate text-2xs uppercase tracking-widest text-content-muted">
              Intelligence
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-2 py-3">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors no-drag',
                isActive
                  ? 'bg-brand/10 text-brand'
                  : 'text-content-secondary hover:bg-terminal-elevated hover:text-content-primary'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="active-nav"
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-brand"
                  />
                )}
                <span className="shrink-0">{item.icon}</span>
                {!sidebarCollapsed && <span className="flex-1">{item.label}</span>}
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span
                    className={cn(
                      'grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-negative px-1 text-2xs font-semibold text-white',
                      sidebarCollapsed && 'absolute right-1 top-1 h-4 min-w-[1rem]'
                    )}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle */}
      <button
        type="button"
        onClick={toggleSidebar}
        className="no-drag flex h-11 items-center gap-3 border-t border-terminal-border px-4 text-content-muted transition-colors hover:text-content-primary"
      >
        <ChevronLeft
          size={18}
          className={cn('transition-transform', sidebarCollapsed && 'rotate-180')}
        />
        {!sidebarCollapsed && <span className="text-xs">Collapse</span>}
      </button>
    </motion.aside>
  )
}
