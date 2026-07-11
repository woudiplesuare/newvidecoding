import type { CreatorType, LaunchVerdict, ScoreFactor } from '@shared/types'

/**
 * Deterministic launch-scoring model.
 *
 * Every function in this module is pure: given the same creator history it
 * always produces the same score, breakdown and verdict. There is no
 * randomness, no network access and no estimation — inputs come exclusively
 * from launches we have persisted, and every point awarded or deducted is
 * itemised in the returned breakdown so the score can explain itself.
 *
 * The module is deliberately free of Electron/Node imports so it can be
 * bundled standalone and exercised by the offline smoke tests
 * (`scripts/smoke/score.smoke.mjs`).
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Inclusive score bounds. */
export const SCORE_MIN = 0
export const SCORE_MAX = 100

/** Neutral starting point before any history is applied. */
const BASELINE = 50

/** Minimum migration rate (graduated / total) for a creator to rate GOOD. */
export const GOOD_MIGRATION_RATE = 0.3

export interface LaunchScore {
  score: number
  breakdown: ScoreFactor[]
}

export interface VerdictResult {
  verdict: LaunchVerdict
  reasons: string[]
}

/**
 * The slice of creator history the model consumes. This intentionally mirrors
 * {@link CreatorStats} minus presentation-only fields, plus the gap to the
 * creator's previous launch (measured, not estimated).
 */
export interface CreatorHistoryInput {
  /** Prior launches by this wallet (excluding the launch being scored). */
  totalLaunches: number
  /** Prior launches in the rolling 24h window. */
  launches24h: number
  /** Prior launches in the rolling 7-day window. */
  launches7d: number
  graduatedLaunches: number
  ruggedLaunches: number
  /** Epoch ms of the earliest observed launch, null when none. */
  firstSeenAt: number | null
  /** Epoch ms of the most recent prior launch, null when none. */
  lastSeenAt: number | null
  /** Instant the current launch happened (anchors all relative windows). */
  now: number
}

function days(ms: number): number {
  return Math.floor(ms / DAY)
}

/**
 * Migration rate = graduated launches / total launches.
 * Null when the creator has no observed history (nothing to divide by).
 */
export function migrationRate(history: {
  totalLaunches: number
  graduatedLaunches: number
}): number | null {
  if (history.totalLaunches <= 0) return null
  return history.graduatedLaunches / history.totalLaunches
}

/**
 * Deterministic GOOD base score from the migration rate alone.
 *
 * Piecewise-linear and continuous, so the score grows smoothly with the
 * measured rate instead of jumping at hard thresholds:
 *
 *   30% → 60 · 40% → 65 · 50% → 70 · 60% → 75 · 70% → 80   (+5 per 10 pts)
 *   then steeper above 70%: 80% → 90 · ≥90% → 100          (+10 per 10 pts)
 *
 * Only defined for rates at/above {@link GOOD_MIGRATION_RATE}; clamped to 100.
 */
export function migrationBaseScore(rate: number): number {
  const clamped = Math.min(1, Math.max(GOOD_MIGRATION_RATE, rate))
  const linear = 60 + (Math.min(clamped, 0.7) - GOOD_MIGRATION_RATE) * 50
  const steep = Math.max(0, clamped - 0.7) * 100
  return Math.round(Math.min(SCORE_MAX, linear + steep))
}

/** Human label for a migration rate, e.g. "33.3%" / "50%". */
function formatRate(rate: number): string {
  return `${Math.round(rate * 1000) / 10}%`
}

function formatGap(ms: number): string {
  if (ms < MINUTE) return `${Math.max(1, Math.floor(ms / 1000))}s`
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m`
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`
  return `${days(ms)}d`
}

/**
 * Deterministic behavioural classification of a creator wallet.
 *
 * Rules (first match wins):
 *  1. no observed launches                          → new
 *  2. ≥10 launches in 24h with zero graduations     → farm
 *  3. any rug with zero graduations, or ≥2 rugs     → high_risk
 *  4. ≥4 launches in 24h or ≥15 in 7d               → serial
 *  5. at least one graduated launch                 → builder
 *  6. anything else                                 → occasional
 */
export function classifyCreator(input: {
  totalLaunches: number
  launches24h: number
  launches7d: number
  graduatedLaunches: number
  ruggedLaunches: number
}): CreatorType {
  if (input.totalLaunches === 0) return 'new'
  if (input.launches24h >= 10 && input.graduatedLaunches === 0) return 'farm'
  if (input.ruggedLaunches >= 2) return 'high_risk'
  if (input.ruggedLaunches >= 1 && input.graduatedLaunches === 0) return 'high_risk'
  if (input.launches24h >= 4 || input.launches7d >= 15) return 'serial'
  if (input.graduatedLaunches >= 1) return 'builder'
  return 'occasional'
}

/**
 * Compose the launch score from measurable creator-history factors.
 *
 * Model: start from a neutral baseline of 50 and apply itemised adjustments.
 * Weights are fixed constants of the model (documented per factor below); the
 * *inputs* are always real observed history. The result is clamped to 0-100.
 */
export function computeLaunchScore(history: CreatorHistoryInput): LaunchScore {
  const breakdown: ScoreFactor[] = [{ label: 'Baseline', points: BASELINE }]

  if (history.totalLaunches === 0) {
    breakdown.push({ label: 'First observed launch from this creator (no history)', points: 0 })
    return finalize(breakdown)
  }

  // --- Proven migrator: migration rate is the primary signal. ---------------
  // A creator whose measured migration rate (graduated / total) is at or above
  // GOOD_MIGRATION_RATE is scored by the dedicated migration model, where the
  // rate drives the score and everything else is a secondary adjustment.
  const rate = migrationRate(history)
  if (rate != null && rate >= GOOD_MIGRATION_RATE) {
    return scoreProvenMigrator(history, rate)
  }

  // --- Graduations: the strongest positive signal we can measure. ----------
  if (history.graduatedLaunches > 0) {
    const points = Math.min(30, history.graduatedLaunches * 15)
    breakdown.push({
      label: `${history.graduatedLaunches} prior graduated launch${history.graduatedLaunches > 1 ? 'es' : ''}`,
      points
    })
  }

  // --- Rugs: the strongest negative signal. --------------------------------
  if (history.ruggedLaunches > 0) {
    const points = -Math.min(40, history.ruggedLaunches * 20)
    breakdown.push({
      label: `${history.ruggedLaunches} known rug${history.ruggedLaunches > 1 ? 's' : ''} in history`,
      points
    })
  }

  // --- Serial-deployer pressure over the last 24 hours. --------------------
  const l24 = history.launches24h
  if (l24 === 0) {
    breakdown.push({ label: 'No other launches in the last 24h', points: 10 })
  } else if (l24 >= 10) {
    breakdown.push({ label: `Launch-farm pace: ${l24} launches in 24h`, points: -30 })
  } else if (l24 >= 6) {
    breakdown.push({ label: `${l24} launches in the last 24h`, points: -20 })
  } else if (l24 >= 3) {
    breakdown.push({ label: `${l24} launches in the last 24h`, points: -10 })
  }
  // 1-2 launches in 24h is unremarkable: no factor.

  // --- Sustained weekly volume. ---------------------------------------------
  if (history.launches7d >= 25) {
    breakdown.push({ label: `${history.launches7d} launches in the last 7 days`, points: -10 })
  }

  // --- Gap since the previous launch. ---------------------------------------
  if (history.lastSeenAt != null) {
    const gap = history.now - history.lastSeenAt
    if (gap >= 0 && gap < 10 * MINUTE) {
      breakdown.push({ label: `Previous launch only ${formatGap(gap)} ago`, points: -15 })
    } else if (gap >= 0 && gap < HOUR) {
      breakdown.push({ label: `Previous launch ${formatGap(gap)} ago`, points: -8 })
    } else if (gap >= DAY) {
      breakdown.push({ label: `Healthy spacing: previous launch ${formatGap(gap)} ago`, points: 5 })
    }
  }

  // --- Observed creator age (first time we saw this wallet launch). ---------
  if (history.firstSeenAt != null) {
    const age = history.now - history.firstSeenAt
    if (age >= 30 * DAY) {
      breakdown.push({ label: `Creator first seen ${days(age)}d ago`, points: 10 })
    } else if (age >= 7 * DAY) {
      breakdown.push({ label: `Creator first seen ${days(age)}d ago`, points: 5 })
    }
  }

  // --- High volume with nothing to show for it. ------------------------------
  if (history.totalLaunches >= 20 && history.graduatedLaunches === 0) {
    breakdown.push({
      label: `${history.totalLaunches} total launches, none graduated`,
      points: -10
    })
  }

  return finalize(breakdown)
}

/**
 * Score a creator whose migration rate is at/above {@link GOOD_MIGRATION_RATE}.
 *
 * The migration rate is the primary factor: the base score comes straight from
 * {@link migrationBaseScore} (60 at 30%, rising smoothly with the rate), and
 * it is itemised as a single explicit "Migration rate" factor on top of the
 * common baseline. Rug history and launch frequency apply smaller, secondary
 * penalties; graduation count, creator age and launch frequency are always
 * listed so every point in the hover breakdown is explainable.
 */
function scoreProvenMigrator(history: CreatorHistoryInput, rate: number): LaunchScore {
  const base = migrationBaseScore(rate)
  const breakdown: ScoreFactor[] = [
    { label: 'Baseline', points: BASELINE },
    {
      label: `Migration rate ${formatRate(rate)}: ${history.graduatedLaunches} of ${history.totalLaunches} launches graduated`,
      points: base - BASELINE
    }
  ]

  // --- Rug history: secondary penalty (migration stays the primary driver). --
  if (history.ruggedLaunches > 0) {
    breakdown.push({
      label: `${history.ruggedLaunches} known rug${history.ruggedLaunches > 1 ? 's' : ''} in history`,
      points: -Math.min(12, history.ruggedLaunches * 4)
    })
  } else {
    breakdown.push({ label: 'No known rugs in history', points: 0 })
  }

  // --- Launch frequency over the last 24 hours. ------------------------------
  const l24 = history.launches24h
  if (l24 >= 10) {
    breakdown.push({ label: `Launch-farm pace: ${l24} launches in 24h`, points: -20 })
  } else if (l24 >= 6) {
    breakdown.push({ label: `${l24} launches in the last 24h`, points: -12 })
  } else if (l24 >= 3) {
    breakdown.push({ label: `${l24} launches in the last 24h`, points: -6 })
  } else if (l24 > 0) {
    breakdown.push({
      label: `${l24} launch${l24 > 1 ? 'es' : ''} in the last 24h (healthy frequency)`,
      points: 0
    })
  } else {
    breakdown.push({ label: 'No other launches in the last 24h (healthy frequency)', points: 0 })
  }

  // --- Observed creator age: informational, so the rate→score mapping stays
  // exactly the documented migration formula. ---------------------------------
  if (history.firstSeenAt != null) {
    breakdown.push({
      label: `Creator first seen ${formatGap(history.now - history.firstSeenAt)} ago`,
      points: 0
    })
  }

  return finalize(breakdown)
}

function finalize(breakdown: ScoreFactor[]): LaunchScore {
  const raw = breakdown.reduce((sum, f) => sum + f.points, 0)
  const score = Math.min(SCORE_MAX, Math.max(SCORE_MIN, raw))
  return { score, breakdown }
}

/**
 * Deterministic trading verdict, derived from the same measured history that
 * produced the score.
 *
 * GOOD is governed by the migration rate alone (the product rule):
 *   migration rate < 30% → never GOOD; ≥ 30% → GOOD.
 * For everything below that threshold the precedence is
 * HIGH RISK → IGNORE → WATCH. Every verdict ships with the concrete facts
 * that triggered it.
 */
export function decideVerdict(history: CreatorHistoryInput, score: number): VerdictResult {
  const facts: string[] = []
  const type = classifyCreator(history)
  const rate = migrationRate(history)

  // GOOD: the creator's measured migration rate clears the 30% bar. The
  // reasons spell out the rate, graduation count, rug history, launch
  // frequency and creator age so the verdict is fully explainable.
  if (rate != null && rate >= GOOD_MIGRATION_RATE) {
    const reasons = [
      `Migration rate ${formatRate(rate)}: ${history.graduatedLaunches} of ${history.totalLaunches} launches graduated`,
      history.ruggedLaunches > 0
        ? `${history.ruggedLaunches} known rug${history.ruggedLaunches > 1 ? 's' : ''} in history`
        : 'No known rugs observed',
      history.launches24h > 0
        ? `${history.launches24h} launch${history.launches24h > 1 ? 'es' : ''} in the last 24h`
        : 'No other launches in the last 24h'
    ]
    if (history.firstSeenAt != null) {
      const age = history.now - history.firstSeenAt
      reasons.push(`Creator first seen ${age >= DAY ? `${days(age)}d` : formatGap(age)} ago`)
    }
    return { verdict: 'good', reasons }
  }

  if (history.totalLaunches === 0) {
    facts.push('First observed launch from this creator')
  } else {
    facts.push(`${history.totalLaunches} prior launches observed`)
    if (history.launches24h > 0) facts.push(`${history.launches24h} launches in the last 24h`)
    if (history.graduatedLaunches > 0) {
      facts.push(`${history.graduatedLaunches} graduated launch${history.graduatedLaunches > 1 ? 'es' : ''}`)
    }
    if (history.ruggedLaunches > 0) facts.push(`${history.ruggedLaunches} known rug${history.ruggedLaunches > 1 ? 's' : ''}`)
    if (history.firstSeenAt != null) {
      const age = history.now - history.firstSeenAt
      if (age >= DAY) facts.push(`Creator first seen ${days(age)}d ago`)
    }
  }

  // HIGH RISK: measured farm behaviour or rug history without redemption.
  if (type === 'farm') {
    return {
      verdict: 'high_risk',
      reasons: [`Launch-farm behaviour: ${history.launches24h} launches in 24h, none graduated`, ...facts]
    }
  }
  if (type === 'high_risk') {
    return {
      verdict: 'high_risk',
      reasons: ['Rug history without a single graduation', ...facts]
    }
  }

  // IGNORE: serial deployment with nothing graduated, or a very low score.
  if (history.launches24h >= 6 && history.graduatedLaunches === 0) {
    return {
      verdict: 'ignore',
      reasons: [`Serial deployer: ${history.launches24h} launches today, none graduated`, ...facts]
    }
  }
  if (score < 35) {
    return { verdict: 'ignore', reasons: [`Score ${score} below attention threshold`, ...facts] }
  }

  // Below the 30% migration bar a launch is never GOOD — it stays WATCH.
  return { verdict: 'watch', reasons: facts }
}
