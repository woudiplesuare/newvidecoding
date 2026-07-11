import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@renderer/lib/cn'

export interface CopyButtonProps {
  /** The full value written to the clipboard. */
  value: string
  className?: string
}

/**
 * Small inline copy-to-clipboard button with a transient "Copied" tooltip.
 * Used next to shortened on-chain values (mint addresses, wallets, signatures)
 * so traders can grab the full value with one click.
 */
export function CopyButton({ value, className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const copy = async (event: React.MouseEvent): Promise<void> => {
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1_500)
    } catch {
      // Clipboard access denied — nothing sensible to do.
    }
  }

  return (
    <span className={cn('relative inline-flex', className)}>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Copied' : 'Copy to clipboard'}
        title={copied ? undefined : 'Copy'}
        className={cn(
          'no-drag inline-flex h-5 w-5 items-center justify-center rounded transition-colors',
          copied
            ? 'text-positive'
            : 'text-content-muted hover:bg-terminal-elevated hover:text-content-primary'
        )}
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
      </button>
      {copied && (
        <span
          role="status"
          className="pointer-events-none absolute -top-6 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded border border-terminal-border bg-terminal-overlay px-1.5 py-0.5 text-2xs font-medium text-content-primary shadow-lg"
        >
          Copied
        </span>
      )}
    </span>
  )
}
