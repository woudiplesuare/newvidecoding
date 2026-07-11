import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Bell, Radar, Rocket, TrendingUp, Users } from 'lucide-react'
import type { DashboardSummary, HistoryEntry, Launch } from '@shared/types'
import { Badge, Card, CardBody, CardHeader, CopyButton, EmptyState, LoadingState, StatCard } from '@renderer/components/ui'
import type { BadgeProps } from '@renderer/components/ui'
import { api } from '@renderer/lib/api'
import { formatDateTime, formatScore, shortenAddress, timeAgo } from '@renderer/lib/format'
import { pumpFunTokenUrl } from '@renderer/lib/links'

const TIER_TONE: Record<string, BadgeProps['tone']> = {
  unrated: 'neutral',
  watch: 'info',
  promising: 'warning',
  trusted: 'positive',
  blacklisted: 'negative'
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [latest, setLatest] = useState<Launch[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const refresh = (): void => {
      Promise.all([api.statistics.dashboard(), api.history.list(8), api.launches.list(6)])
        .then(([s, h, l]) => {
          setSummary(s)
          setHistory(h)
          setLatest(l)
        })
        .finally(() => setLoading(false))
    }
    refresh()
    // Live-refresh whenever the monitoring engine reports a change.
    const unsubscribe = api.events.onChange(refresh)
    return unsubscribe
  }, [])

  if (loading || !summary) {
    return <LoadingState label="Loading dashboard…" />
  }

  return (
    <div className="space-y-4">
      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Tracked developers"
          value={summary.trackedDevelopers}
          icon={<Users size={18} />}
          accent="brand"
        />
        <StatCard
          label="Actively monitored"
          value={summary.monitoredDevelopers}
          icon={<Radar size={18} />}
          accent="info"
        />
        <StatCard
          label="Launches (24h)"
          value={summary.launchesLast24h}
          icon={<Rocket size={18} />}
          accent="positive"
        />
        <StatCard
          label="Avg. alpha score"
          value={formatScore(summary.averageAlphaScore)}
          icon={<TrendingUp size={18} />}
          accent="warning"
        />
      </div>

      {/* Latest real launches from the live feed */}
      <Card>
        <CardHeader
          title="Latest launches"
          subtitle="Newest tokens detected by the live Pump.fun feed"
          actions={
            <Link to="/launches" className="text-xs font-medium text-brand hover:underline no-drag">
              View all
            </Link>
          }
        />
        <CardBody className="p-0">
          {latest.length === 0 ? (
            <EmptyState
              title="No launches detected yet"
              description="New Pump.fun tokens appear here in real time."
            />
          ) : (
            <ul className="divide-y divide-terminal-border">
              {latest.map((launch) => (
                <li key={launch.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Rocket size={14} className="shrink-0 text-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-content-primary">
                      <span className="font-medium">{launch.symbol}</span>{' '}
                      <span className="text-content-muted">· {launch.name}</span>
                    </p>
                    <p className="flex items-center gap-1 font-mono text-2xs text-content-muted">
                      {shortenAddress(launch.tokenAddress)}
                      <CopyButton value={launch.tokenAddress} />
                    </p>
                  </div>
                  {launch.chain === 'solana' && (
                    <a
                      href={pumpFunTokenUrl(launch.tokenAddress)}
                      target="_blank"
                      rel="noreferrer"
                      className="no-drag text-2xs font-medium text-content-secondary hover:text-brand"
                    >
                      Pump.fun
                    </a>
                  )}
                  <span
                    className="w-16 text-right font-mono text-2xs text-content-muted"
                    title={formatDateTime(launch.detectedAt)}
                  >
                    {timeAgo(launch.detectedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Top developers */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Top developers by alpha score"
            subtitle="Highest-conviction developers on your watchlist"
            actions={
              <Link
                to="/developers"
                className="text-xs font-medium text-brand hover:underline no-drag"
              >
                View all
              </Link>
            }
          />
          <CardBody className="p-0">
            {summary.topDevelopers.length === 0 ? (
              <EmptyState title="No developers yet" description="Add developers to see rankings." />
            ) : (
              <ul className="divide-y divide-terminal-border">
                {summary.topDevelopers.map((dev, index) => (
                  <li key={dev.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-5 text-center font-mono text-sm text-content-muted">
                      {index + 1}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-content-primary">{dev.name}</p>
                    </div>
                    <Badge tone={TIER_TONE[dev.tier] ?? 'neutral'}>{dev.tier}</Badge>
                    <span className="w-10 text-right font-mono text-sm font-semibold text-brand">
                      {formatScore(dev.alphaScore)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader title="Recent activity" subtitle="Latest audit-log events" />
          <CardBody className="p-0">
            {history.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="divide-y divide-terminal-border">
                {history.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 px-4 py-2.5">
                    <Activity size={14} className="mt-0.5 shrink-0 text-content-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-content-secondary">{entry.message}</p>
                      <p className="text-2xs text-content-muted">{timeAgo(entry.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Unread notifications callout */}
      {summary.unreadNotifications > 0 && (
        <Link to="/notifications" className="block no-drag">
          <Card className="flex items-center gap-3 border-brand/30 bg-brand/5 p-4 transition-colors hover:bg-brand/10">
            <Bell size={18} className="text-brand" />
            <span className="text-sm text-content-primary">
              You have{' '}
              <span className="font-semibold text-brand">{summary.unreadNotifications}</span> unread
              notifications
            </span>
          </Card>
        </Link>
      )}
    </div>
  )
}
