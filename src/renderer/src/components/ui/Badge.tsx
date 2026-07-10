import type { HTMLAttributes } from 'react'
import { cn } from '@renderer/lib/cn'

type Tone = 'neutral' | 'brand' | 'positive' | 'negative' | 'warning' | 'info'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone
}

const TONES: Record<Tone, string> = {
  neutral: 'bg-terminal-elevated text-content-secondary border-terminal-border',
  brand: 'bg-brand/10 text-brand border-brand/30',
  positive: 'bg-positive/10 text-positive border-positive/30',
  negative: 'bg-negative/10 text-negative border-negative/30',
  warning: 'bg-warning/10 text-warning border-warning/30',
  info: 'bg-info/10 text-info border-info/30'
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-2xs font-medium uppercase tracking-wide',
        TONES[tone],
        className
      )}
      {...props}
    />
  )
}
