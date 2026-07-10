import { X } from 'lucide-react'
import type { Tag as TagModel } from '@shared/types'
import { cn } from '@renderer/lib/cn'

const COLOR_MAP: Record<string, string> = {
  brand: 'bg-brand/10 text-brand border-brand/30',
  positive: 'bg-positive/10 text-positive border-positive/30',
  negative: 'bg-negative/10 text-negative border-negative/30',
  warning: 'bg-warning/10 text-warning border-warning/30',
  info: 'bg-info/10 text-info border-info/30',
  neutral: 'bg-terminal-elevated text-content-secondary border-terminal-border'
}

interface TagChipProps {
  tag: TagModel
  onRemove?: (tag: TagModel) => void
  onClick?: (tag: TagModel) => void
  active?: boolean
  className?: string
}

export function TagChip({ tag, onRemove, onClick, active, className }: TagChipProps) {
  const color = COLOR_MAP[tag.color] ?? COLOR_MAP.neutral
  return (
    <span
      onClick={onClick ? () => onClick(tag) : undefined}
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-2xs font-medium',
        color,
        onClick && 'cursor-pointer hover:brightness-125',
        active && 'ring-1 ring-brand',
        className
      )}
    >
      {tag.name}
      {onRemove && (
        <button
          type="button"
          className="rounded-full hover:bg-white/10"
          onClick={(e) => {
            e.stopPropagation()
            onRemove(tag)
          }}
          aria-label={`Remove ${tag.name}`}
        >
          <X size={11} />
        </button>
      )}
    </span>
  )
}
