import { Fragment, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Circle, Rocket } from 'lucide-react'
import type { Launch, LaunchVerdict } from '@shared/types'
import { externalLinks } from '@shared/links'
import {
  Card,
  EmptyState,
  LoadingState,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr
} from '@renderer/components/ui'
import { cn } from '@renderer/lib/cn'
import { formatDuration, formatPercent, formatUsd, shortenAddress, timeAgo } from '@renderer/lib/format'
import { useLaunchStore } from '@renderer/store/useLaunchStore'
import { CopyButton } from '@renderer/components/launches/CopyButton'
import { ExternalLinkButton } from '@renderer/components/launches/ExternalLink'
import { LaunchDetail } from '@renderer/components/launches/LaunchDetail'
import { ScoreCell } from '@renderer/components/launches/ScoreCell'
import { VerdictBadge } from '@renderer/components/launches/VerdictBadge'

type VerdictFilter = 'all' | LaunchVerdict

const FILTERS: Array<{ key: VerdictFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'good', label: 'Good' },
  { key: 'watch', label: 'Watch' },
  { key: 'high_risk', label: 'High risk' },
  { key: 'ignore', label: 'Ignore' }
]

export function LaunchesPage() {
  const { launches, loading, load } = useLaunchStore()
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [filter, setFilter] = useState<VerdictFilter>('all')

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const visible = filter === 'all' ? launches : launches.filter((l) => l.verdict === filter)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-content-secondary">
            <Rocket size={18} className="text-brand" />
            <span className="text-sm">
              <span className="font-semibold text-content-primary">{visible.length}</span>
              {filter === 'all' ? ' launches detected' : ` of ${launches.length} launches`}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-2xs font-medium uppercase tracking-wide transition-colors',
                  filter === f.key
                    ? 'border-brand/60 bg-brand/10 text-brand'
                    : 'border-terminal-border text-content-muted hover:text-content-secondary'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-terminal-border bg-terminal-bg px-3 py-1.5">
          <Circle size={8} className="animate-pulse-dot fill-positive text-positive" />
          <span className="text-2xs font-medium uppercase tracking-wider text-content-secondary">
            Live feed
          </span>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading && launches.length === 0 ? (
          <LoadingState label="Loading launches…" />
        ) : visible.length === 0 ? (
          <EmptyState
            title={filter === 'all' ? 'No launches detected yet' : 'No launches match this filter'}
            description={
              filter === 'all'
                ? 'New Pump.fun token creations appear here in real time.'
                : 'Verdicts are assigned as launches are detected — switch filters to see the rest of the feed.'
            }
          />
        ) : (
          <Table>
            <Thead>
              <Tr className="hover:bg-transparent">
                <Th className="w-8" />
                <Th>Verdict</Th>
                <Th className="text-right">Score</Th>
                <Th>Token</Th>
                <Th>Creator</Th>
                <Th className="text-right">Age</Th>
                <Th className="text-right" title="Time between block time and local detection">
                  Delay
                </Th>
                <Th className="text-right" title="Market cap in USD (bonding curve × live SOL price)">
                  MC
                </Th>
                <Th className="text-right">Curve</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {visible.map((launch) => (
                <Fragment key={launch.id}>
                  <LaunchRow
                    launch={launch}
                    expanded={expandedId === launch.id}
                    onToggle={() =>
                      setExpandedId((current) => (current === launch.id ? null : launch.id))
                    }
                  />
                  {expandedId === launch.id && (
                    <tr className="bg-terminal-bg/60">
                      <td colSpan={10} className="border-b border-terminal-border">
                        <LaunchDetail launch={launch} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

function LaunchRow({
  launch,
  expanded,
  onToggle
}: {
  launch: Launch
  expanded: boolean
  onToggle: () => void
}) {
  const isSolana = launch.chain === 'solana'
  const detectionDelay =
    launch.launchedAt != null ? launch.detectedAt - launch.launchedAt : null

  return (
    <tr
      onClick={onToggle}
      className={cn(
        'cursor-pointer transition-colors hover:bg-terminal-elevated/50',
        expanded && 'bg-terminal-elevated/40'
      )}
    >
      <Td className="w-8 text-content-muted">
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </Td>
      <Td>
        <VerdictBadge verdict={launch.verdict} reasons={launch.verdictReasons} />
      </Td>
      <Td className="text-right">
        <ScoreCell score={launch.alphaScore} breakdown={launch.scoreBreakdown} />
      </Td>
      <Td className="text-content-primary">
        <div className="flex items-center gap-1.5">
          <span className="font-medium">{launch.symbol}</span>
          <CopyButton value={launch.tokenAddress} label="mint" />
        </div>
        <div className="max-w-[160px] truncate text-2xs text-content-muted" title={launch.name}>
          {launch.name}
        </div>
      </Td>
      <Td>
        <div className="flex items-center gap-1">
          {launch.creatorAddress ? (
            <>
              <span
                className="font-mono text-2xs text-content-secondary"
                title={launch.creatorAddress}
              >
                {launch.developerName ?? shortenAddress(launch.creatorAddress)}
              </span>
              <CopyButton value={launch.creatorAddress} />
            </>
          ) : (
            <span className="text-content-muted">—</span>
          )}
        </div>
      </Td>
      <Td
        className="text-right font-mono text-2xs tabular-nums text-content-muted"
        title={launch.launchedAt != null ? new Date(launch.launchedAt).toLocaleString() : undefined}
      >
        {timeAgo(launch.launchedAt ?? launch.detectedAt)}
      </Td>
      <Td className="text-right font-mono text-2xs tabular-nums text-content-muted">
        {formatDuration(detectionDelay)}
      </Td>
      <Td className="text-right font-mono text-xs tabular-nums text-content-secondary">
        {formatUsd(launch.marketCapUsd)}
      </Td>
      <Td className="text-right">
        <CurveProgress value={launch.curveProgress} />
      </Td>
      <Td className="text-right">
        {isSolana ? (
          <div className="flex items-center justify-end gap-1">
            <ExternalLinkButton url={externalLinks.pumpFunCoin(launch.tokenAddress)}>
              Pump
            </ExternalLinkButton>
            <ExternalLinkButton url={externalLinks.solscanToken(launch.tokenAddress)}>
              Scan
            </ExternalLinkButton>
          </div>
        ) : (
          <span className="text-content-muted">—</span>
        )}
      </Td>
    </tr>
  )
}

function CurveProgress({ value }: { value: number | null }) {
  if (value == null) return <span className="text-content-muted">—</span>
  return (
    <div className="inline-flex items-center gap-2">
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-terminal-elevated">
        <div
          className={cn('h-full rounded-full', value >= 1 ? 'bg-brand' : 'bg-positive')}
          style={{ width: `${Math.min(100, value * 100)}%` }}
        />
      </div>
      <span className="font-mono text-2xs tabular-nums text-content-secondary">
        {formatPercent(value, 0)}
      </span>
    </div>
  )
}
