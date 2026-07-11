import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import type { Launch } from '@shared/types'
import { LAUNCH_VERDICT_LABELS } from '@shared/types'
import { externalLinks } from '@shared/links'
import { cn } from '@renderer/lib/cn'
import {
  formatCompact,
  formatDateTime,
  formatDuration,
  formatPercent,
  formatSol,
  formatUsd
} from '@renderer/lib/format'
import { useLaunchStore } from '@renderer/store/useLaunchStore'
import { CopyButton } from './CopyButton'
import { ExternalLinkButton } from './ExternalLink'
import { CreatorIntelPanel } from './CreatorIntelPanel'
import { VerdictBadge } from './VerdictBadge'

function AddressRow({ label, value, link }: { label: string; value: string; link?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-2xs uppercase tracking-wider text-content-muted">
        {label}
      </span>
      <span className="truncate font-mono text-xs text-content-secondary" title={value}>
        {value}
      </span>
      <CopyButton value={value} label="Copy" />
      {link && <ExternalLinkButton url={link}>Solscan</ExternalLinkButton>}
    </div>
  )
}

function MarketStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-2xs uppercase tracking-wider text-content-muted">{label}</div>
      <div className="font-mono text-sm tabular-nums text-content-primary">{value}</div>
    </div>
  )
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="mb-2 text-2xs font-semibold uppercase tracking-wider text-content-muted">
      {children}
    </div>
  )
}

/**
 * The expanded, fully actionable view of a launch: complete identifiers with
 * copy actions, one-click links into every major trading tool, the itemised
 * score, the verdict rationale, live creator intelligence and on-chain
 * bonding-curve market state.
 */
export function LaunchDetail({ launch }: { launch: Launch }) {
  const refreshMarket = useLaunchStore((s) => s.refreshMarket)
  const [refreshing, setRefreshing] = useState(false)

  const mint = launch.tokenAddress
  const isSolana = launch.chain === 'solana'

  const refresh = async () => {
    setRefreshing(true)
    try {
      await refreshMarket(launch.id)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="grid gap-6 px-4 py-4 lg:grid-cols-2">
      {/* Left column: identifiers + actions */}
      <div className="space-y-4">
        <div>
          <SectionTitle>Identifiers</SectionTitle>
          <div className="space-y-1.5">
            <AddressRow
              label="Mint"
              value={mint}
              link={isSolana ? externalLinks.solscanToken(mint) : undefined}
            />
            {launch.creatorAddress && (
              <AddressRow
                label="Creator"
                value={launch.creatorAddress}
                link={isSolana ? externalLinks.solscanAccount(launch.creatorAddress) : undefined}
              />
            )}
            {launch.signature && (
              <AddressRow
                label="Signature"
                value={launch.signature}
                link={isSolana ? externalLinks.solscanTx(launch.signature) : undefined}
              />
            )}
            {launch.bondingCurveAddress && (
              <AddressRow
                label="Bonding curve"
                value={launch.bondingCurveAddress}
                link={
                  isSolana ? externalLinks.solscanAccount(launch.bondingCurveAddress) : undefined
                }
              />
            )}
          </div>
        </div>

        {isSolana && (
          <div>
            <SectionTitle>Open in</SectionTitle>
            <div className="flex flex-wrap gap-1.5">
              <ExternalLinkButton url={externalLinks.pumpFunCoin(mint)}>Pump.fun</ExternalLinkButton>
              <ExternalLinkButton url={externalLinks.solscanToken(mint)}>Solscan</ExternalLinkButton>
              <ExternalLinkButton url={externalLinks.gmgnToken(mint)}>GMGN</ExternalLinkButton>
              <ExternalLinkButton url={externalLinks.bullxToken(mint)}>BullX</ExternalLinkButton>
              <ExternalLinkButton url={externalLinks.photonToken(mint)}>Photon</ExternalLinkButton>
            </div>
          </div>
        )}

        <div>
          <SectionTitle>Timing</SectionTitle>
          <div className="grid grid-cols-3 gap-x-6 gap-y-3">
            <MarketStat
              label="Block time"
              value={launch.launchedAt != null ? formatDateTime(launch.launchedAt) : '—'}
            />
            <MarketStat label="Detected" value={formatDateTime(launch.detectedAt)} />
            <MarketStat
              label="Detection delay"
              value={
                launch.launchedAt != null
                  ? formatDuration(launch.detectedAt - launch.launchedAt)
                  : '—'
              }
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <SectionTitle>On-chain market (bonding curve)</SectionTitle>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                void refresh()
              }}
              disabled={refreshing || !launch.bondingCurveAddress}
              className="mb-2 inline-flex items-center gap-1 rounded border border-terminal-border px-2 py-0.5 text-2xs text-content-secondary transition-colors hover:border-brand/50 hover:text-brand disabled:opacity-40"
            >
              <RefreshCw size={11} className={cn(refreshing && 'animate-spin')} />
              Refresh
            </button>
          </div>
          <div className="grid grid-cols-3 gap-x-6 gap-y-3 sm:grid-cols-4">
            <MarketStat label="Market cap" value={formatUsd(launch.marketCapUsd)} />
            <MarketStat label="SOL raised" value={formatSol(launch.solRaised)} />
            <MarketStat label="Curve progress" value={formatPercent(launch.curveProgress)} />
            <MarketStat label="Token supply" value={formatCompact(launch.tokenSupply)} />
          </div>
          <div className="mt-1 text-2xs text-content-muted">
            {launch.marketUpdatedAt != null
              ? `Decoded from the bonding-curve account (USD via cached live SOL price) · updated ${formatDateTime(launch.marketUpdatedAt)}`
              : 'Not fetched yet — refresh to decode the bonding-curve account.'}
          </div>
        </div>
      </div>

      {/* Right column: decision support */}
      <div className="space-y-4">
        <div>
          <SectionTitle>Verdict</SectionTitle>
          <div className="space-y-1.5">
            <VerdictBadge verdict={launch.verdict} reasons={[]} showReason={false} />
            {launch.verdictReasons.length > 0 ? (
              <ul className="space-y-0.5">
                {launch.verdictReasons.map((reason, i) => (
                  <li key={i} className="text-xs text-content-secondary">
                    · {reason}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-xs text-content-muted">
                {launch.verdict
                  ? LAUNCH_VERDICT_LABELS[launch.verdict]
                  : 'No verdict recorded for this launch.'}
              </div>
            )}
          </div>
        </div>

        <div>
          <SectionTitle>Score breakdown</SectionTitle>
          {launch.scoreBreakdown.length > 0 ? (
            <ul className="space-y-1">
              {launch.scoreBreakdown.map((factor, i) => (
                <li key={i} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-content-secondary">{factor.label}</span>
                  <span
                    className={cn(
                      'font-mono tabular-nums',
                      factor.points > 0
                        ? 'text-positive'
                        : factor.points < 0
                          ? 'text-negative'
                          : 'text-content-muted'
                    )}
                  >
                    {factor.points > 0 ? `+${factor.points}` : factor.points}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-xs text-content-muted">
              No breakdown recorded (launch predates the scoring model).
            </div>
          )}
        </div>

        {launch.creatorAddress && (
          <div>
            <SectionTitle>Creator intelligence</SectionTitle>
            <CreatorIntelPanel address={launch.creatorAddress} chain={launch.chain} />
          </div>
        )}
      </div>
    </div>
  )
}
