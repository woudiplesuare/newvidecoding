import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Developer } from '@shared/types'
import { Button, Modal } from '@renderer/components/ui'

interface DeleteConfirmModalProps {
  developer: Developer | null
  onClose: () => void
  onConfirm: (id: number) => Promise<void>
}

export function DeleteConfirmModal({ developer, onClose, onConfirm }: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = async () => {
    if (!developer) return
    setDeleting(true)
    setError(null)
    try {
      await onConfirm(developer.id)
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal
      open={Boolean(developer)}
      onClose={onClose}
      size="sm"
      title="Delete developer"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-negative/10 text-negative">
          <AlertTriangle size={20} />
        </div>
        <div className="space-y-2">
          <p className="text-sm text-content-primary">
            Remove <span className="font-semibold">{developer?.name}</span> from your watchlist?
          </p>
          <p className="text-xs text-content-muted">
            This permanently deletes the developer and their tag associations. Historical launches
            are preserved but detached.
          </p>
          {error && <p className="text-xs text-negative">{error}</p>}
        </div>
      </div>
    </Modal>
  )
}
