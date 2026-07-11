import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Circle, Rocket } from 'lucide-react'
import type { Launch, LaunchStatus } from '@shared/types'
import { CHAIN_LABELS, type Chain } from '@shared/constants'
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Toggle,
  Tr
} from '@renderer/components/ui'
import type { BadgeProps } from '@renderer/components/ui'
import { formatUsd, formatScore, shortenAddress, timeAgo } from '@renderer/lib/format'
import { useLaunchStore } from '@renderer/store/useLaunchStore'

const STATUS_TONE: Record<LaunchStatus, BadgeProps['tone']> = {
  detected: 'info',
  live: 'positive',
  graduated: 'brand',
  rugged: 'negative',
  dead: 'neutral'
}

function scoreTone(score: number): string {
  if (score >= 80) return 'text-positive'
  if (score >= 50) return 'text-warning'
  return 'text-negative'
}

export function LaunchesPage() {
  const { launches, loading, load } = useLaunchStore()
  const [hideSerial, setHideSerial] = useState(true)

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const visible = useMemo(
    () => (hideSerial ? launches.filter((l) => !l.creatorStats?.isSerial) : launches),
    [launches, hideSerial]
  )
  const hiddenCount = launches.length - visible.length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-content-secondary">
          <Rocket size={18} className="text-brand" />
          <span className="text-sm">
            <span className="font-semibold text-content-primary">{visible.length}</span> launches
            {hiddenCount > 0 && (
              <span className="text-content-muted"> · {hiddenCount} from serial deployers hidden</span>
            )}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2">
            <span className="text-2xs font-medium uppercase tracking-wider text-content-secondary">
              Hide serial deployers
            </span>
            <Toggle
              checked={hideSerial}
              onChange={setHideSerial}
              aria-label="Hide launches from serial deployers"
            />
          </label>
          <div className="flex items-center gap-2 rounded-full border border-terminal-border bg-terminal-bg px-3 py-1.5">
            <Circle size={8} className="animate-pulse-dot fill-positive text-positive" />
            <span className="text-2xs font-medium uppercase tracking-wider text-content-secondary">
              Live feed
            </span>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading && launches.length === 0 ? (
          <LoadingState label="Loading launches…" />
        ) : visible.length === 0 ? (
          <EmptyState
            title={launches.length === 0 ? 'No launches detected yet' : 'All launches filtered out'}
            description={
              launches.length === 0
                ? 'When a monitored developer deploys a token, it appears here in real time.'
                : 'Every detected launch came from a serial deployer. Disable the filter to inspect them.'
            }
          />
        ) : (
          <Table>
            <Thead>
              <Tr className="hover:bg-transparent">
                <Th>Token</Th>
                <Th>Creator</Th>
                <Th>Chain</Th>
                <Th>Status</Th>
                <Th className="text-right">Market cap</Th>
                <Th className="text-right">Liquidity</Th>
                <Th className="text-right">Alpha</Th>
                <Th className="text-right">Detected</Th>
              </Tr>
            </Thead>
            <Tbody>
              {visible.map((launch) => (
                <LaunchRow key={launch.id} launch={launch} />
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

/**
 * Creator wallet with its observed on-chain history: how many launches we have
 * seen from this wallet, its recent frequency and when it was first seen. A
 * red "serial" badge marks token farms (thresholds in shared constants).
 */
function CreatorCell({ launch }: { launch: Launch }) {
  const stats = launch.creatorStats

  if (!launch.developerName && !launch.creatorAddress) {
    return <span className="text-content-muted">—</span>
  }

  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5">
        {launch.developerName ? (
          <span className="text-content-primary">{launch.developerName}</span>
        ) : (
          <span
            className="font-mono text-2xs text-content-secondary"
            title={launch.creatorAddress ?? undefined}
          >
            {shortenAddress(launch.creatorAddress!)}
          </span>
        )}
        {stats?.isSerial && <Badge tone="negative">serial</Badge>}
      </div>
      {stats && (
        <div className="text-2xs text-content-muted">
          {stats.launchCount === 1
            ? 'first launch seen from this wallet'
            : `${stats.launchCount} launches · ${stats.launchesLastHour}/1h · ${stats.launchesLast24h}/24h · first seen ${timeAgo(stats.firstSeenAt)}`}
        </div>
      )}
    </div>
  )
}

function LaunchRow({ launch }: { launch: Launch }) {
  return (
    <motion.tr
      initial={{ opacity: 0, backgroundColor: 'rgba(245,158,11,0.12)' }}
      animate={{ opacity: 1, backgroundColor: 'rgba(0,0,0,0)' }}
      transition={{ duration: 0.8 }}
      className="transition-colors hover:bg-terminal-elevated/50"
    >
      <Td className="text-content-primary">
        <div className="font-medium">{launch.symbol}</div>
        <div className="text-2xs text-content-muted" title={launch.tokenAddress}>
          {launch.name}
        </div>
      </Td>
      <Td>
        <CreatorCell launch={launch} />
      </Td>
      <Td>
        <span className="text-2xs uppercase tracking-wide text-content-muted">
          {CHAIN_LABELS[launch.chain as Chain]}
        </span>
      </Td>
      <Td>
        <Badge tone={STATUS_TONE[launch.status]}>{launch.status}</Badge>
      </Td>
      <Td className="text-right font-mono tabular-nums">{formatUsd(launch.marketCapUsd)}</Td>
      <Td className="text-right font-mono tabular-nums">{formatUsd(launch.liquidityUsd)}</Td>
      <Td className="text-right">
        <span className={`font-mono font-semibold tabular-nums ${scoreTone(launch.alphaScore)}`}>
          {formatScore(launch.alphaScore)}
        </span>
      </Td>
      <Td className="text-right font-mono text-2xs text-content-muted" title={shortenAddress(launch.tokenAddress)}>
        {timeAgo(launch.detectedAt)}
      </Td>
    </motion.tr>
  )
}
