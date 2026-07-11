import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@renderer/lib/cn'

/**
 * One-click clipboard copy with inline confirmation. Used for mint, creator
 * and signature values so a trader can paste straight into a trading tool.
 */
export function CopyButton({
  value,
  label,
  className
}: {
  value: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const copy = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation()
      void navigator.clipboard.writeText(value).then(() => {
        setCopied(true)
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 1_200)
      })
    },
    [value]
  )

  return (
    <button
      type="button"
      onClick={copy}
      title={label ? `Copy ${label}` : 'Copy'}
      className={cn(
        'inline-flex items-center gap-1 rounded p-1 text-content-muted transition-colors',
        'hover:bg-terminal-elevated hover:text-content-primary',
        copied && 'text-positive hover:text-positive',
        className
      )}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {label ? <span className="text-2xs">{copied ? 'Copied' : label}</span> : null}
    </button>
  )
}
