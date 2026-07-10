import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import {
  CHAINS,
  CHAIN_LABELS,
  DEVELOPER_TIERS,
  DEVELOPER_TIER_LABELS,
  type Chain,
  type DeveloperTier
} from '@shared/constants'
import type { CreateDeveloperInput, Developer } from '@shared/types'
import { Button, Input, Modal, Select, Textarea, Toggle, TagChip } from '@renderer/components/ui'
import { useDeveloperStore } from '@renderer/store/useDeveloperStore'

interface DeveloperFormModalProps {
  open: boolean
  onClose: () => void
  /** When provided the modal edits this developer, otherwise it creates one. */
  developer?: Developer | null
}

interface FormState {
  name: string
  primaryAddress: string
  chain: Chain
  tier: DeveloperTier
  alphaScore: number
  monitoringEnabled: boolean
  notes: string
  tagIds: number[]
}

function initialState(developer?: Developer | null): FormState {
  return {
    name: developer?.name ?? '',
    primaryAddress: developer?.primaryAddress ?? '',
    chain: developer?.chain ?? 'solana',
    tier: developer?.tier ?? 'unrated',
    alphaScore: developer?.alphaScore ?? 0,
    monitoringEnabled: developer?.monitoringEnabled ?? false,
    notes: developer?.notes ?? '',
    tagIds: developer?.tags.map((t) => t.id) ?? []
  }
}

export function DeveloperFormModal({ open, onClose, developer }: DeveloperFormModalProps) {
  const { tags, addDeveloper, editDeveloper, addTag } = useDeveloperStore()
  const [form, setForm] = useState<FormState>(() => initialState(developer))
  const [newTag, setNewTag] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isEdit = Boolean(developer)

  // Re-seed the form whenever the target developer or open-state changes.
  useEffect(() => {
    if (open) {
      setForm(initialState(developer))
      setError(null)
      setNewTag('')
    }
  }, [open, developer])

  const patch = (partial: Partial<FormState>) => setForm((prev) => ({ ...prev, ...partial }))

  const toggleTag = (id: number) =>
    patch({
      tagIds: form.tagIds.includes(id)
        ? form.tagIds.filter((t) => t !== id)
        : [...form.tagIds, id]
    })

  const handleCreateTag = async () => {
    const name = newTag.trim()
    if (!name) return
    try {
      const tag = await addTag({ name })
      patch({ tagIds: [...form.tagIds, tag.id] })
      setNewTag('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handleSubmit = async () => {
    setError(null)
    setSaving(true)
    try {
      const payload: CreateDeveloperInput = {
        name: form.name,
        primaryAddress: form.primaryAddress,
        chain: form.chain,
        tier: form.tier,
        alphaScore: Number(form.alphaScore) || 0,
        monitoringEnabled: form.monitoringEnabled,
        notes: form.notes.trim() ? form.notes.trim() : null,
        tagIds: form.tagIds
      }
      if (isEdit && developer) {
        await editDeveloper(developer.id, payload)
      } else {
        await addDeveloper(payload)
      }
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit developer' : 'Add developer'}
      description={
        isEdit
          ? 'Update the tracked developer profile.'
          : 'Track a new developer by their primary on-chain address.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add developer'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-md border border-negative/40 bg-negative/10 px-3 py-2 text-xs text-negative">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Name">
            <Input
              value={form.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder="e.g. Pump Whale #1"
              autoFocus
            />
          </Field>
          <Field label="Chain">
            <Select
              value={form.chain}
              onChange={(e) => patch({ chain: e.target.value as Chain })}
              options={CHAINS.map((c) => ({ value: c, label: CHAIN_LABELS[c] }))}
            />
          </Field>
        </div>

        <Field label="Primary address">
          <Input
            value={form.primaryAddress}
            onChange={(e) => patch({ primaryAddress: e.target.value })}
            placeholder="0x… or Solana address"
            className="font-mono"
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Tier">
            <Select
              value={form.tier}
              onChange={(e) => patch({ tier: e.target.value as DeveloperTier })}
              options={DEVELOPER_TIERS.map((t) => ({ value: t, label: DEVELOPER_TIER_LABELS[t] }))}
            />
          </Field>
          <Field label={`Alpha score (${form.alphaScore})`}>
            <input
              type="range"
              min={0}
              max={100}
              value={form.alphaScore}
              onChange={(e) => patch({ alphaScore: Number(e.target.value) })}
              className="mt-3 w-full accent-brand"
            />
          </Field>
        </div>

        <Field label="Tags">
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.length === 0 && (
              <span className="text-xs text-content-muted">No tags yet — create one below.</span>
            )}
            {tags.map((tag) => (
              <TagChip
                key={tag.id}
                tag={tag}
                active={form.tagIds.includes(tag.id)}
                onClick={() => toggleTag(tag.id)}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleCreateTag()
                }
              }}
              placeholder="New tag name"
            />
            <Button variant="outline" size="md" onClick={handleCreateTag}>
              <Plus size={14} /> Add
            </Button>
          </div>
        </Field>

        <Field label="Notes">
          <Textarea
            rows={3}
            value={form.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder="Optional context about this developer…"
          />
        </Field>

        <label className="flex items-center justify-between rounded-md border border-terminal-border bg-terminal-bg px-3 py-2.5">
          <div>
            <p className="text-sm text-content-primary">Enable monitoring</p>
            <p className="text-xs text-content-muted">
              Watch this developer&apos;s on-chain activity in real time.
            </p>
          </div>
          <Toggle
            checked={form.monitoringEnabled}
            onChange={(v) => patch({ monitoringEnabled: v })}
            aria-label="Enable monitoring"
          />
        </label>
      </div>
    </Modal>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-content-secondary">{label}</span>
      {children}
    </label>
  )
}
