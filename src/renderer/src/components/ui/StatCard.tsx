import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@renderer/lib/cn'

interface StatCardProps {
  label: string
  value: ReactNode
  icon?: ReactNode
  delta?: { value: string; positive: boolean }
  accent?: 'brand' | 'positive' | 'negative' | 'info' | 'warning'
}

const ACCENTS = {
  brand: 'text-brand',
  positive: 'text-positive',
  negative: 'text-negative',
  info: 'text-info',
  warning: 'text-warning'
}

export function StatCard({ label, value, icon, delta, accent = 'brand' }: StatCardProps) {
  return (
    <motion.div
      className="panel shadow-panel p-4"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-content-muted">
          {label}
        </span>
        {icon && <span className={cn('opacity-80', ACCENTS[accent])}>{icon}</span>}
      </div>
      <div className="mt-2 flex items-end justify-between">
        <span className="font-mono text-2xl font-semibold tabular-nums text-content-primary">
          {value}
        </span>
        {delta && (
          <span
            className={cn(
              'text-xs font-medium',
              delta.positive ? 'text-positive' : 'text-negative'
            )}
          >
            {delta.positive ? '▲' : '▼'} {delta.value}
          </span>
        )}
      </div>
    </motion.div>
  )
}
