import { ALPHA_SCORE_MAX, ALPHA_SCORE_MIN } from '@shared/constants'
import type { Developer, Launch } from '@shared/types'
import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'

const log = createLogger('AlphaScoreEngine')

/** Weighted signals that will eventually feed the proprietary score. */
export interface AlphaScoreFactors {
  historicalSuccessRate: number
  launchVelocity: number
  liquidityQuality: number
  holderDistribution: number
  developerReputation: number
}

export interface AlphaScoreResult {
  score: number
  factors: Partial<AlphaScoreFactors>
  explanation: string
}

/**
 * Computes the proprietary Alpha Score.
 *
 * STUB: returns a neutral, deterministic placeholder so the UI and persistence
 * layers have something to render. The real weighting model, back-testing and
 * calibration arrive in a later phase.
 */
export class AlphaScoreEngine extends BaseEngine {
  readonly name = 'AlphaScoreEngine'

  async start(): Promise<void> {
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'stub — heuristic model not yet implemented'
    log.info('Alpha score engine started (stub)')
  }

  async stop(): Promise<void> {
    this.state = 'idle'
    this.startedAt = null
    log.info('Alpha score engine stopped (stub)')
  }

  /** STUB scoring for a developer. */
  scoreDeveloper(_developer: Developer): AlphaScoreResult {
    return {
      score: this.clamp(ALPHA_SCORE_MIN),
      factors: {},
      explanation: 'Alpha Score engine not yet implemented (foundation phase).'
    }
  }

  /** STUB scoring for a single launch. */
  scoreLaunch(_launch: Launch): AlphaScoreResult {
    return {
      score: this.clamp(ALPHA_SCORE_MIN),
      factors: {},
      explanation: 'Alpha Score engine not yet implemented (foundation phase).'
    }
  }

  private clamp(value: number): number {
    return Math.min(ALPHA_SCORE_MAX, Math.max(ALPHA_SCORE_MIN, value))
  }
}

export const alphaScoreEngine = new AlphaScoreEngine()
