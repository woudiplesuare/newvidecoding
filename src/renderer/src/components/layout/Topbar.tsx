import { useLocation } from 'react-router-dom'
import { Circle } from 'lucide-react'

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/developers': 'Developers',
  '/launches': 'Launches',
  '/notifications': 'Notifications',
  '/statistics': 'Statistics',
  '/settings': 'Settings'
}

export function Topbar() {
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? 'Crypto Alpha Intelligence'

  return (
    <header className="drag-region flex h-14 items-center justify-between border-b border-terminal-border bg-terminal-surface px-6">
      <div>
        <h1 className="text-sm font-semibold text-content-primary">{title}</h1>
        <p className="text-2xs uppercase tracking-widest text-content-muted">
          Real-time crypto developer intelligence
        </p>
      </div>

      <div className="no-drag flex items-center gap-2 rounded-full border border-terminal-border bg-terminal-bg px-3 py-1.5">
        <Circle size={8} className="animate-pulse-dot fill-positive text-positive" />
        <span className="text-2xs font-medium uppercase tracking-wider text-content-secondary">
          Monitoring active
        </span>
      </div>
    </header>
  )
}
