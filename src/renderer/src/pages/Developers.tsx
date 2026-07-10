import { useEffect, useMemo, useState } from 'react'
import { Plus, RotateCcw, Search, Users } from 'lucide-react'
import {
  CHAINS,
  CHAIN_LABELS,
  DEVELOPER_TIERS,
  DEVELOPER_TIER_LABELS
} from '@shared/constants'
import type { Developer } from '@shared/types'
import { Button, Card, Input, LoadingState, Select, TagChip } from '@renderer/components/ui'
import { DeveloperTable } from '@renderer/components/developers/DeveloperTable'
import { DeveloperFormModal } from '@renderer/components/developers/DeveloperFormModal'
import { DeleteConfirmModal } from '@renderer/components/developers/DeleteConfirmModal'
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

      <DeveloperFormModal open={formOpen} onClose={() => setFormOpen(false)} developer={editing} />
      <DeleteConfirmModal
        developer={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={deleteDeveloper}
      />
    </div>
  )
}
