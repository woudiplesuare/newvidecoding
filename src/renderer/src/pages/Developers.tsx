import { useEffect, useMemo, useState } from 'react'
import { Check, Plus, Radar, RotateCcw, Search, Users } from 'lucide-react'
import {
  CHAINS,
  CHAIN_LABELS,
  DEVELOPER_TIERS,
  DEVELOPER_TIER_LABELS
} from '@shared/constants'
import type { CreatorSummary, Developer } from '@shared/types'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CopyButton,
  EmptyState,
  Input,
  LoadingState,
  Select,
  TagChip
} from '@renderer/components/ui'
import { DeveloperTable } from '@renderer/components/developers/DeveloperTable'
import { DeveloperFormModal } from '@renderer/components/developers/DeveloperFormModal'
import { DeleteConfirmModal } from '@renderer/components/developers/DeleteConfirmModal'
import { api } from '@renderer/lib/api'
import { formatDateTime, shortenAddress, timeAgo } from '@renderer/lib/format'
import { solscanAccountUrl } from '@renderer/lib/links'
import { useDeveloperStore } from '@renderer/store/useDeveloperStore'

export function DevelopersPage() {
  const { developers, tags, query, loading, error, load, loadTags, setQuery, resetQuery, deleteDeveloper } =
    useDeveloperStore()

  const [searchDraft, setSearchDraft] = useState(query.search ?? '')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Developer | null>(null)
  const [deleting, setDeleting] = useState<Developer | null>(null)

  // Initial load.
  useEffect(() => {
    load()
    loadTags()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Debounce the search box so we don't hit the DB on every keystroke.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchDraft !== query.search) setQuery({ search: searchDraft })
    }, 250)
    return () => clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft])

  const monitoredValue = useMemo(() => {
    if (query.monitoringEnabled === true) return 'on'
    if (query.monitoringEnabled === false) return 'off'
    return 'all'
  }, [query.monitoringEnabled])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (dev: Developer) => {
    setEditing(dev)
    setFormOpen(true)
  }

  const handleReset = () => {
    setSearchDraft('')
    resetQuery()
  }

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-content-secondary">
          <Users size={18} className="text-brand" />
          <span className="text-sm">
            <span className="font-semibold text-content-primary">{developers.length}</span>{' '}
            developers tracked
          </span>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus size={16} /> Add developer
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Input
              icon={<Search size={15} />}
              placeholder="Search name or address…"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </div>
          <Select
            value={query.chain ?? 'all'}
            onChange={(e) => setQuery({ chain: e.target.value as never })}
            options={[
              { value: 'all', label: 'All chains' },
              ...CHAINS.map((c) => ({ value: c, label: CHAIN_LABELS[c] }))
            ]}
          />
          <Select
            value={query.tier ?? 'all'}
            onChange={(e) => setQuery({ tier: e.target.value as never })}
            options={[
              { value: 'all', label: 'All tiers' },
              ...DEVELOPER_TIERS.map((t) => ({ value: t, label: DEVELOPER_TIER_LABELS[t] }))
            ]}
          />
          <Select
            value={monitoredValue}
            onChange={(e) => {
              const v = e.target.value
              setQuery({ monitoringEnabled: v === 'all' ? 'all' : v === 'on' })
            }}
            options={[
              { value: 'all', label: 'Any status' },
              { value: 'on', label: 'Monitored' },
              { value: 'off', label: 'Not monitored' }
            ]}
          />
          <Button variant="outline" onClick={handleReset}>
            <RotateCcw size={14} /> Reset
          </Button>
        </div>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-terminal-border pt-3">
            <span className="mr-1 text-2xs uppercase tracking-wider text-content-muted">Tags:</span>
            <TagChip
              tag={{ id: -1, name: 'All', color: 'neutral', createdAt: 0 }}
              active={query.tagId === 'all' || query.tagId === undefined}
              onClick={() => setQuery({ tagId: 'all' })}
            />
            {tags.map((tag) => (
              <TagChip
                key={tag.id}
                tag={tag}
                active={query.tagId === tag.id}
                onClick={() => setQuery({ tagId: tag.id })}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {error && (
          <div className="border-b border-negative/40 bg-negative/10 px-4 py-2 text-xs text-negative">
            {error}
          </div>
        )}
        {loading && developers.length === 0 ? (
          <LoadingState label="Loading developers…" />
        ) : (
          <DeveloperTable onEdit={openEdit} onDelete={setDeleting} />
        )}
      </Card>

      {/* Real creator wallets discovered by the live Pump.fun feed */}
      <DiscoveredCreators />

      <DeveloperFormModal open={formOpen} onClose={() => setFormOpen(false)} developer={editing} />
      <DeleteConfirmModal
        developer={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={deleteDeveloper}
      />
    </div>
  )
}

/**
 * Creator wallets aggregated from real detected launches. One click adds a
 * creator to the tracked-developers watchlist with monitoring enabled.
 */
function DiscoveredCreators() {
  const { addDeveloper, load } = useDeveloperStore()
  const [creators, setCreators] = useState<CreatorSummary[]>([])
  const [tracking, setTracking] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadCreators = async (): Promise<void> => {
    try {
      setCreators(await api.launches.creators(12))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  useEffect(() => {
    loadCreators()
    // Refresh whenever the monitoring pipeline records something new.
    const unsubscribe = api.events.onChange(() => void loadCreators())
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const track = async (creator: CreatorSummary): Promise<void> => {
    setTracking(creator.address)
    setError(null)
    try {
      await addDeveloper({
        name: `Creator ${shortenAddress(creator.address)}`,
        primaryAddress: creator.address,
        chain: creator.chain,
        tier: 'watch',
        monitoringEnabled: true
      })
      await Promise.all([loadCreators(), load()])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setTracking(null)
    }
  }

  return (
    <Card>
      <CardHeader
        title="Discovered creators"
        subtitle="Real creator wallets from the live Pump.fun feed — most recently active first"
        actions={<Radar size={16} className="text-brand" />}
      />
      <CardBody className="p-0">
        {error && (
          <div className="border-b border-negative/40 bg-negative/10 px-4 py-2 text-xs text-negative">
            {error}
          </div>
        )}
        {creators.length === 0 ? (
          <EmptyState
            title="No creators discovered yet"
            description="Creator wallets appear here as soon as the live feed detects launches."
          />
        ) : (
          <ul className="divide-y divide-terminal-border">
            {creators.map((creator) => (
              <li key={`${creator.chain}:${creator.address}`} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <a
                      href={creator.chain === 'solana' ? solscanAccountUrl(creator.address) : undefined}
                      target="_blank"
                      rel="noreferrer"
                      title={creator.address}
                      className="no-drag font-mono text-xs text-content-primary transition-colors hover:text-brand"
                    >
                      {shortenAddress(creator.address, 6, 6)}
                    </a>
                    <CopyButton value={creator.address} />
                  </div>
                  <p className="text-2xs text-content-muted">
                    {creator.launchCount} launch{creator.launchCount === 1 ? '' : 'es'}
                    {creator.lastSymbol && <> · latest {creator.lastSymbol}</>}
                  </p>
                </div>
                <span
                  className="font-mono text-2xs text-content-muted"
                  title={formatDateTime(creator.lastSeenAt)}
                >
                  {timeAgo(creator.lastSeenAt)}
                </span>
                {creator.developerId != null ? (
                  <span className="inline-flex items-center gap-1 text-2xs font-medium text-positive">
                    <Check size={12} /> Tracked
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={tracking === creator.address}
                    onClick={() => void track(creator)}
                  >
                    <Plus size={13} /> Track
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}
