import type { ReactNode } from 'react'
import { ExternalLink as ExternalLinkIcon } from 'lucide-react'
import { api } from '@renderer/lib/api'
import { cn } from '@renderer/lib/cn'

/** Open a whitelisted https URL through the main process (default browser). */
export function openExternal(url: string): void {
  void api.system.openExternal(url).catch(() => {
    // Non-whitelisted or malformed URL — nothing to do in the renderer.
  })
}

/** Small labelled button that opens an external trading/explorer link. */
export function ExternalLinkButton({
  url,
  children,
  className
}: {
  url: string
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        openExternal(url)
      }}
      className={cn(
        'inline-flex items-center gap-1 rounded border border-terminal-border bg-terminal-elevated px-2 py-1',
        'text-2xs font-medium text-content-secondary transition-colors',
        'hover:border-brand/50 hover:text-brand',
        className
      )}
    >
      {children}
      <ExternalLinkIcon size={11} className="opacity-60" />
    </button>
  )
}
