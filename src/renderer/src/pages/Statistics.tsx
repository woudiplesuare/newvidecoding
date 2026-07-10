import { useEffect, useMemo, useState } from 'react'
import { BarChart3, LineChart as LineChartIcon } from 'lucide-react'
import type { DashboardSummary, Statistic } from '@shared/types'
import { Card, CardBody, CardHeader, EmptyState, LoadingState, StatCard } from '@renderer/components/ui'
import { api } from '@renderer/lib/api'
import { formatNumber, formatScore } from '@renderer/lib/format'

export function StatisticsPage() {
  const [launches, setLaunches] = useState<Statistic[]>([])
  const [alpha, setAlpha] = useState<Statistic[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.statistics.series('launches.detected.daily'),
      api.statistics.series('alpha.average.daily'),
      api.statistics.dashboard()
    ])
      .then(([l, a, s]) => {
        setLaunches(l)
        setAlpha(a)
        setSummary(s)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState label="Loading statistics…" />

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total launches" value={formatNumber(summary.totalLaunches)} accent="positive" />
          <StatCard label="Launches (24h)" value={formatNumber(summary.launchesLast24h)} accent="brand" />
          <StatCard label="Tracked developers" value={formatNumber(summary.trackedDevelopers)} accent="info" />
          <StatCard label="Avg. alpha score" value={formatScore(summary.averageAlphaScore)} accent="warning" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Launches detected"
            subtitle="Daily · last 14 days"
            actions={<BarChart3 size={16} className="text-brand" />}
          />
          <CardBody>
            {launches.length === 0 ? (
              <EmptyState title="No data yet" />
            ) : (
              <BarChart data={launches} />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Average alpha score"
            subtitle="Daily · last 14 days"
            actions={<LineChartIcon size={16} className="text-info" />}
          />
          <CardBody>
            {alpha.length === 0 ? <EmptyState title="No data yet" /> : <LineChart data={alpha} />}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

function BarChart({ data }: { data: Statistic[] }) {
  const max = useMemo(() => Math.max(1, ...data.map((d) => d.value)), [data])
  return (
    <div className="flex h-48 items-end gap-1.5">
      {data.map((point) => (
        <div key={point.id} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="text-2xs text-content-muted opacity-0 transition-opacity group-hover:opacity-100">
            {point.value}
          </span>
          <div
            className="w-full rounded-t bg-brand/70 transition-all group-hover:bg-brand"
            style={{ height: `${(point.value / max) * 100}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function LineChart({ data }: { data: Statistic[] }) {
  const { path, area, points, min, max } = useMemo(() => {
    const width = 100
    const height = 100
    const values = data.map((d) => d.value)
    const lo = Math.min(...values)
    const hi = Math.max(...values)
    const range = hi - lo || 1
    const step = data.length > 1 ? width / (data.length - 1) : width

    const coords = data.map((d, i) => {
      const x = i * step
      const y = height - ((d.value - lo) / range) * height
      return { x, y }
    })

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ')
    const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`
    return { path: linePath, area: areaPath, points: coords, min: lo, max: hi }
  }, [data])

  return (
    <div className="relative h-48">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id="alpha-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--color-info))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="rgb(var(--color-info))" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#alpha-fill)" />
        <path
          d={path}
          fill="none"
          stroke="rgb(var(--color-info))"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="1.4"
            fill="rgb(var(--color-info))"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex flex-col justify-between text-2xs text-content-muted">
        <span>{formatScore(max)}</span>
        <span>{formatScore(min)}</span>
      </div>
    </div>
  )
}
