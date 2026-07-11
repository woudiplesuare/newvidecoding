import { useEffect, useState } from 'react'
import type { CreatorStats, CreatorType } from '@shared/types'
import { CREATOR_TYPE_LABELS } from '@shared/types'
import type { Chain } from '@shared/constants'
import { Badge, type BadgeProps } from '@renderer/components/ui'
import { api } from '@renderer/lib/api'
import { formatDateTime, formatDuration, formatPercent, timeAgo } from '@renderer/lib/format'

const TYPE_TONE: Record<CreatorType, BadgeProps['tone']> = {
  new: 'info',
  occasional: 'neutral',
  builder: 'positive',
  serial: 'warning',
  farm: 'negative',
  high_risk: 'negative'
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-2xs uppercase tracking-wider text-content-muted">{label}</div>
      <div className="font-mono text-sm tabular-nums text-content-primary">{value}</div>
    </div>
  )
}

/**
 * Creator intelligence for the expanded launch row. Every figure is computed
 * live from the launches we have persisted for this wallet — observed history
 * only, nothing estimated.
 */
export function CreatorIntelPanel({ address, chain }: { address: string; chain: Chain }) {
  const [stats, setStats] = useState<CreatorStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setStats(null)
    setError(null)
    api.creators
      .stats(address, chain)
      .then((s) => {
        if (!cancelled) setStats(s)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [address, chain])

  if (error) {
    return <div className="text-xs text-negative">Failed to load creator history: {error}</div>
  }
  if (!stats) {
    return <div className="text-xs text-content-muted">Loading creator history…</div>
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge tone={TYPE_TONE[stats.creatorType]}>{CREATOR_TYPE_LABELS[stats.creatorType]}</Badge>
        <span className="text-2xs text-content-muted">
          derived from {stats.totalLaunches} observed launch{stats.totalLaunches === 1 ? '' : 'es'}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-3 sm:grid-cols-5">
        <Stat label="Total launches" value={String(stats.totalLaunches)} />
        <Stat label="Last 24h" value={String(stats.launches24h)} />
        <Stat label="Last 7d" value={String(stats.launches7d)} />
        <Stat label="Graduated" value={String(stats.graduatedLaunches)} />
        <Stat label="Known rugs" value={String(stats.ruggedLaunches)} />
        <Stat
          label="Success rate"
          value={stats.successRate == null ? '—' : formatPercent(stats.successRate, 0)}
        />
        <Stat
          label="First seen"
          value={stats.firstSeenAt == null ? '—' : timeAgo(stats.firstSeenAt)}
        />
        <Stat
          label="Last seen"
          value={stats.lastSeenAt == null ? '—' : timeAgo(stats.lastSeenAt)}
        />
        <Stat
          label="Avg launch gap"
          value={
            stats.avgTimeBetweenLaunchesMs == null
              ? '—'
              : formatDuration(stats.avgTimeBetweenLaunchesMs)
          }
        />
        <Stat label="As of" value={formatDateTime(stats.asOf)} />
      </div>
    </div>
  )
}
