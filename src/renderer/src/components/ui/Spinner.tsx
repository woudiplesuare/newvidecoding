import { Loader2 } from 'lucide-react'
import { cn } from '@renderer/lib/cn'

export function Spinner({ className, size = 18 }: { className?: string; size?: number }) {
  return <Loader2 size={size} className={cn('animate-spin text-brand', className)} />
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-content-muted">
      <Spinner size={24} />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <p className="text-sm font-medium text-content-secondary">{title}</p>
      {description && <p className="max-w-sm text-xs text-content-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
