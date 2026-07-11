import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Circle, ExternalLink, FileJson, Rocket, Search } from 'lucide-react'
import type { Launch } from '@shared/types'
import {
  Card,
  CopyButton,
  EmptyState,
  Input,
  LoadingState,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr
} from '@renderer/components/ui'
import { formatDateTime, formatScore, shortenAddress, timeAgo } from '@renderer/lib/format'
import {
  bullxTokenUrl,
  gmgnTokenUrl,
  pumpFunTokenUrl,
  solscanAccountUrl,
  solscanTokenUrl,
  solscanTxUrl
} from '@renderer/lib/links'
import { useLaunchStore } from '@renderer/store/useLaunchStore'

function scoreTone(score: number): string {
  if (score >= 80) return 'text-positive'
  if (score >= 50) return 'text-warning'
  return 'text-negative'
}

export function LaunchesPage() {
  const { launches, loading, load } = useLaunchStore()
  const [search, setSearch] = useState('')

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return launches
    return launches.filter(
      (l) =>
        l.symbol.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.tokenAddress.toLowerCase().includes(q) ||
        (l.creatorAddress ?? '').toLowerCase().includes(q) ||
        (l.developerName ?? '').toLowerCase().includes(q)
    )
  }, [launches, search])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-content-secondary">
          <Rocket size={18} className="text-brand" />
          <span className="text-sm">
            <span className="font-semibold text-content-primary">{launches.length}</span> launches
            detected
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-72">
            <Input
              icon={<Search size={15} />}
              placeholder="Filter by name, symbol, mint or creator…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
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
        ) : launches.length === 0 ? (
          <EmptyState
            title="No launches detected yet"
            description="Live Pump.fun monitoring is running — new tokens appear here the moment they are created on-chain."
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matches" description="No launch matches the current filter." />
        ) : (
          <Table>
            <Thead>
              <Tr className="hover:bg-transparent">
                <Th>Token</Th>
                <Th>Mint</Th>
                <Th>Creator</Th>
                <Th className="text-right">Alpha</Th>
                <Th>Tx</Th>
                <Th className="text-right">Detected</Th>
                <Th className="text-right">Open in</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.map((launch) => (
                <LaunchRow key={launch.id} launch={launch} />
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

/** External quick-action link rendered as a compact pill button. */
function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={`Open on ${label}`}
      className="no-drag inline-flex h-6 items-center rounded border border-terminal-border px-1.5 text-2xs font-medium text-content-secondary transition-colors hover:border-brand hover:text-brand"
    >
      {label}
    </a>
  )
}

function LaunchRow({ launch }: { launch: Launch }) {
  const isSolana = launch.chain === 'solana'
  return (
    <motion.tr
      initial={{ opacity: 0, backgroundColor: 'rgba(245,158,11,0.12)' }}
      animate={{ opacity: 1, backgroundColor: 'rgba(0,0,0,0)' }}
      transition={{ duration: 0.8 }}
      className="transition-colors hover:bg-terminal-elevated/50"
    >
      {/* Token name + symbol (+ metadata URI when available) */}
      <Td className="text-content-primary">
        <div className="flex items-center gap-1.5">
          <span className="font-medium">{launch.symbol}</span>
          {launch.metadataUri && (
            <a
              href={launch.metadataUri}
              target="_blank"
              rel="noreferrer"
              title={`Metadata: ${launch.metadataUri}`}
              className="no-drag text-content-muted transition-colors hover:text-brand"
            >
              <FileJson size={12} />
            </a>
          )}
        </div>
        <div className="max-w-40 truncate text-2xs text-content-muted" title={launch.name}>
          {launch.name}
        </div>
      </Td>

      {/* Mint address: shortened + copy */}
      <Td>
        <div className="flex items-center gap-1">
          <a
            href={isSolana ? solscanTokenUrl(launch.tokenAddress) : undefined}
            target="_blank"
            rel="noreferrer"
            title={launch.tokenAddress}
            className="no-drag font-mono text-xs text-content-secondary transition-colors hover:text-brand"
          >
            {shortenAddress(launch.tokenAddress)}
          </a>
          <CopyButton value={launch.tokenAddress} />
        </div>
      </Td>

      {/* Creator wallet (+ tracked developer name) */}
      <Td>
        {launch.creatorAddress ? (
          <div>
            {launch.developerName && (
              <div className="text-xs font-medium text-brand">{launch.developerName}</div>
            )}
            <div className="flex items-center gap-1">
              <a
                href={isSolana ? solscanAccountUrl(launch.creatorAddress) : undefined}
                target="_blank"
                rel="noreferrer"
                title={launch.creatorAddress}
                className="no-drag font-mono text-2xs text-content-secondary transition-colors hover:text-brand"
              >
                {shortenAddress(launch.creatorAddress)}
              </a>
              <CopyButton value={launch.creatorAddress} />
            </div>
          </div>
        ) : (
          <span className="text-content-muted">—</span>
        )}
      </Td>

      {/* Alpha score */}
      <Td className="text-right">
        <span className={`font-mono font-semibold tabular-nums ${scoreTone(launch.alphaScore)}`}>
          {formatScore(launch.alphaScore)}
        </span>
      </Td>

      {/* Transaction signature */}
      <Td>
        {launch.signature ? (
          <div className="flex items-center gap-1">
            <a
              href={isSolana ? solscanTxUrl(launch.signature) : undefined}
              target="_blank"
              rel="noreferrer"
              title={launch.signature}
              className="no-drag inline-flex items-center gap-1 font-mono text-2xs text-content-secondary transition-colors hover:text-brand"
            >
              {shortenAddress(launch.signature)}
              <ExternalLink size={10} />
            </a>
            <CopyButton value={launch.signature} />
          </div>
        ) : (
          <span className="text-content-muted">—</span>
        )}
      </Td>

      {/* Detection time */}
      <Td
        className="text-right font-mono text-2xs text-content-muted"
        title={formatDateTime(launch.detectedAt)}
      >
        {timeAgo(launch.detectedAt)}
      </Td>

      {/* Quick actions */}
      <Td className="text-right">
        {isSolana ? (
          <div className="flex items-center justify-end gap-1">
            <QuickLink href={pumpFunTokenUrl(launch.tokenAddress)} label="Pump.fun" />
            <QuickLink href={solscanTokenUrl(launch.tokenAddress)} label="Solscan" />
            <QuickLink href={gmgnTokenUrl(launch.tokenAddress)} label="GMGN" />
            <QuickLink href={bullxTokenUrl(launch.tokenAddress)} label="BullX" />
          </div>
        ) : (
          <span className="text-content-muted">—</span>
        )}
      </Td>
    </motion.tr>
  )
}
