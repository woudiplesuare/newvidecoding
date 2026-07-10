import { Pencil, Trash2 } from 'lucide-react'
import type { Developer, DeveloperSortField } from '@shared/types'
import { DEVELOPER_TIER_LABELS, CHAIN_LABELS, type DeveloperTier } from '@shared/constants'
import {
  Badge,
  Button,
  EmptyState,
  SortableTh,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Toggle,
  Tr,
  TagChip
} from '@renderer/components/ui'
import type { BadgeProps } from '@renderer/components/ui'
import { shortenAddress, formatNumber, formatScore } from '@renderer/lib/format'
import { useDeveloperStore } from '@renderer/store/useDeveloperStore'

const TIER_TONE: Record<DeveloperTier, BadgeProps['tone']> = {
  unrated: 'neutral',
  watch: 'info',
  promising: 'warning',
  trusted: 'positive',
  blacklisted: 'negative'
}

function scoreTone(score: number): string {
  if (score >= 80) return 'text-positive'
  if (score >= 50) return 'text-warning'
  return 'text-negative'
}

interface DeveloperTableProps {
  onEdit: (developer: Developer) => void
  onDelete: (developer: Developer) => void
}

export function DeveloperTable({ onEdit, onDelete }: DeveloperTableProps) {
  const { developers, query, setQuery, toggleMonitoring } = useDeveloperStore()

  const sort = (field: DeveloperSortField) => {
    const direction =
      query.sortField === field && query.sortDirection === 'desc' ? 'asc' : 'desc'
    setQuery({ sortField: field, sortDirection: direction })
  }

  if (developers.length === 0) {
    return (
      <EmptyState
        title="No developers match your filters"
        description="Try clearing filters or add a new developer to start building your watchlist."
      />
    )
  }

  const isActive = (field: DeveloperSortField) => query.sortField === field
  const direction = query.sortDirection ?? 'desc'

  return (
    <Table>
      <Thead>
        <Tr className="hover:bg-transparent">
          <SortableTh active={isActive('name')} direction={direction} onSort={() => sort('name')}>
            Developer
          </SortableTh>
          <Th>Address</Th>
          <SortableTh active={isActive('tier')} direction={direction} onSort={() => sort('tier')}>
            Tier
          </SortableTh>
          <SortableTh
            active={isActive('alphaScore')}
            direction={direction}
            onSort={() => sort('alphaScore')}
            className="text-right"
          >
            Alpha
          </SortableTh>
          <SortableTh
            active={isActive('launchCount')}
            direction={direction}
            onSort={() => sort('launchCount')}
            className="text-right"
          >
            Launches
          </SortableTh>
          <Th>Tags</Th>
          <Th className="text-center">Monitor</Th>
          <Th className="text-right">Actions</Th>
        </Tr>
      </Thead>
      <Tbody>
        {developers.map((dev) => (
          <Tr key={dev.id}>
            <Td className="text-content-primary">
              <div className="font-medium">{dev.name}</div>
              <div className="text-2xs uppercase tracking-wide text-content-muted">
                {CHAIN_LABELS[dev.chain]}
              </div>
            </Td>
            <Td className="font-mono text-xs">{shortenAddress(dev.primaryAddress)}</Td>
            <Td>
              <Badge tone={TIER_TONE[dev.tier]}>{DEVELOPER_TIER_LABELS[dev.tier]}</Badge>
            </Td>
            <Td className="text-right">
              <span className={`font-mono font-semibold tabular-nums ${scoreTone(dev.alphaScore)}`}>
                {formatScore(dev.alphaScore)}
              </span>
            </Td>
            <Td className="text-right font-mono tabular-nums">{formatNumber(dev.launchCount)}</Td>
            <Td>
              <div className="flex flex-wrap gap-1">
                {dev.tags.length === 0 ? (
                  <span className="text-2xs text-content-muted">—</span>
                ) : (
                  dev.tags.map((tag) => <TagChip key={tag.id} tag={tag} />)
                )}
              </div>
            </Td>
            <Td>
              <div className="flex justify-center">
                <Toggle
                  checked={dev.monitoringEnabled}
                  onChange={(v) => toggleMonitoring(dev.id, v)}
                  aria-label={`Toggle monitoring for ${dev.name}`}
                />
              </div>
            </Td>
            <Td>
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(dev)}
                  aria-label={`Edit ${dev.name}`}
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(dev)}
                  aria-label={`Delete ${dev.name}`}
                  className="hover:text-negative"
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  )
}
