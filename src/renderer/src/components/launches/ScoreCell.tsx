import type { ScoreFactor } from '@shared/types'
import { cn } from '@renderer/lib/cn'
import { formatScore } from '@renderer/lib/format'

function scoreTone(score: number): string {
  if (score >= 70) return 'text-positive'
  if (score >= 45) return 'text-warning'
  return 'text-negative'
}

/**
 * The launch score with its full factor breakdown on hover — the score always
 * explains exactly which measured facts produced it.
 */
export function ScoreCell({ score, breakdown }: { score: number; breakdown: ScoreFactor[] }) {
  return (
    <div className="group relative inline-block">
      <span
        className={cn(
          'cursor-help font-mono text-sm font-semibold tabular-nums underline decoration-dotted decoration-content-muted/50 underline-offset-4',
          scoreTone(score)
        )}
      >
        {formatScore(score)}
      </span>
      {breakdown.length > 0 && (
        <div
          className={cn(
            'pointer-events-none invisible absolute right-0 top-full z-30 mt-1 w-72 opacity-0',
            'rounded-md border border-terminal-border bg-terminal-surface p-3 shadow-lg',
            'transition-opacity duration-100 group-hover:visible group-hover:opacity-100'
          )}
        >
          <div className="mb-2 text-2xs font-semibold uppercase tracking-wider text-content-muted">
            Score {formatScore(score)} — why
          </div>
          <ul className="space-y-1">
            {breakdown.map((factor, i) => (
              <li key={i} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-content-secondary">{factor.label}</span>
                <span
                  className={cn(
                    'shrink-0 font-mono tabular-nums',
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
        </div>
      )}
    </div>
  )
}
