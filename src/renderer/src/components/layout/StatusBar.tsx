import { useEffect, useState } from 'react'
import { Database, Cpu, GitBranch } from 'lucide-react'
import { api } from '@renderer/lib/api'

/** Bloomberg-style bottom status strip showing runtime + build metadata. */
export function StatusBar() {
  const [version, setVersion] = useState<{ app: string; electron: string; node: string } | null>(
    null
  )
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    api.system
      .version()
      .then((v) => setVersion(v))
      .catch(() => setVersion(null))
    const t = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <footer className="flex h-7 items-center justify-between border-t border-terminal-border bg-terminal-surface px-4 text-2xs text-content-muted">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <Database size={11} className="text-positive" /> SQLite · connected
        </span>
        <span className="flex items-center gap-1.5">
          <Cpu size={11} className="text-info" /> Engines · idle (stub)
        </span>
      </div>
      <div className="flex items-center gap-4 font-mono tabular-nums">
        {version && (
          <span className="flex items-center gap-1.5">
            <GitBranch size={11} /> v{version.app} · electron {version.electron}
          </span>
        )}
        <span>{clock.toLocaleTimeString()}</span>
      </div>
    </footer>
  )
}
