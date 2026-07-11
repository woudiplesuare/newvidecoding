import type { LaunchVerdict } from '@shared/types'
import { LAUNCH_VERDICT_LABELS } from '@shared/types'
import { Badge, type BadgeProps } from '@renderer/components/ui'

export const VERDICT_TONE: Record<LaunchVerdict, BadgeProps['tone']> = {
  good: 'positive',
  watch: 'warning',
  ignore: 'neutral',
  high_risk: 'negative'
}

/**
 * The trading verdict with its primary reason directly visible — a trader
 * should never have to guess why a launch is flagged.
 */
export function VerdictBadge({
  verdict,
  reasons,
  showReason = true
}: {
  verdict: LaunchVerdict | null
  reasons: string[]
  showReason?: boolean
}) {
  if (!verdict) return <span className="text-content-muted">—</span>
  return (
    <div className="flex flex-col gap-0.5">
      <Badge tone={VERDICT_TONE[verdict]}>{LAUNCH_VERDICT_LABELS[verdict]}</Badge>
      {showReason && reasons.length > 0 && (
        <span className="max-w-[180px] truncate text-2xs text-content-muted" title={reasons.join(' · ')}>
          {reasons[0]}
        </span>
      )}
    </div>
  )
}
