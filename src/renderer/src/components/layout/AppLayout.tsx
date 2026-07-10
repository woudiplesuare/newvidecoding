import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { StatusBar } from './StatusBar'

/** Top-level chrome: sidebar + header + routed content + status bar. */
export function AppLayout() {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-terminal-bg">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1600px] p-6">
            <Outlet />
          </div>
        </main>
        <StatusBar />
      </div>
    </div>
  )
}
