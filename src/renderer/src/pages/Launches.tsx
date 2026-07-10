import { useEffect } from 'react'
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

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-content-secondary">
          <Rocket size={18} className="text-brand" />
          <span className="text-sm">
            <span className="font-semibold text-content-primary">{launches.length}</span> launches
            detected
          </span>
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
        ) : launches.length === 0 ? (
          <EmptyState
            title="No launches detected yet"
            description="When a monitored developer deploys a token, it appears here in real time."
          />
        ) : (
          <Table>
            <Thead>
              <Tr className="hover:bg-transparent">
                <Th>Token</Th>
                <Th>Developer</Th>
                <Th>Chain</Th>
                <Th>Status</Th>
                <Th className="text-right">Market cap</Th>
                <Th className="text-right">Liquidity</Th>
                <Th className="text-right">Alpha</Th>
                <Th className="text-right">Detected</Th>
              </Tr>
            </Thead>
            <Tbody>
              {launches.map((launch) => (
                <LaunchRow key={launch.id} launch={launch} />
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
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
        {launch.chain === 'solana' ? (
          <a
            href={`https://pump.fun/${launch.tokenAddress}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium hover:text-brand hover:underline"
            title="Open on Pump.fun"
          >
            {launch.symbol}
          </a>
        ) : (
          <div className="font-medium">{launch.symbol}</div>
        )}
        <div className="text-2xs text-content-muted">{launch.name}</div>
      </Td>
      <Td>
        {launch.developerName ?? (
          launch.creatorAddress ? (
            <span className="font-mono text-2xs text-content-secondary" title={launch.creatorAddress}>
              {shortenAddress(launch.creatorAddress)}
            </span>
          ) : (
            <span className="text-content-muted">—</span>
          )
        )}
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
