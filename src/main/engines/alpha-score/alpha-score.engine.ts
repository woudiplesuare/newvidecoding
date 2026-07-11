import type { ScoreFactor, LaunchVerdict } from '@shared/types'
import type { Chain } from '@shared/constants'
import { BaseEngine } from '../engine.types'
import { createLogger } from '@main/lib/logger'
import { launchRepository } from '@main/repositories'
import {
  computeLaunchScore,
  decideVerdict,
  type CreatorHistoryInput
} from './score.model'

const log = createLogger('AlphaScoreEngine')

export interface LaunchAssessment {
  score: number
  breakdown: ScoreFactor[]
  verdict: LaunchVerdict
  verdictReasons: string[]
}

/**
 * Computes the deterministic launch score and trading verdict.
 *
 * The engine is a thin orchestrator: it loads the creator's *measured* launch
 * history from SQLite and hands it to the pure functions in
 * {@link ./score.model}, which itemise every point so the result can explain
 * itself. Nothing is estimated: a creator with no history simply scores the
 * neutral baseline with a "no history" factor.
 */
export class AlphaScoreEngine extends BaseEngine {
  readonly name = 'AlphaScoreEngine'

  async start(): Promise<void> {
    this.state = 'running'
    this.startedAt = Date.now()
    this.detail = 'deterministic creator-history model'
    log.info('Alpha score engine started')
  }

  async stop(): Promise<void> {
    this.state = 'idle'
    this.startedAt = null
    log.info('Alpha score engine stopped')
  }

  /**
   * Assess a launch by `creatorAddress` at instant `now`, using only launches
   * recorded strictly before `now` (so the launch being scored never feeds its
   * own score).
   */
  assessLaunch(creatorAddress: string | null, chain: Chain, now: number): LaunchAssessment {
    const history = this.loadHistory(creatorAddress, chain, now)
    const { score, breakdown } = computeLaunchScore(history)
    const { verdict, reasons } = decideVerdict(history, score)
    return { score, breakdown, verdict, verdictReasons: reasons }
  }

  private loadHistory(
    creatorAddress: string | null,
    chain: Chain,
    now: number
  ): CreatorHistoryInput {
    if (!creatorAddress) {
      return {
        totalLaunches: 0,
        launches24h: 0,
        launches7d: 0,
        graduatedLaunches: 0,
        ruggedLaunches: 0,
        firstSeenAt: null,
        lastSeenAt: null,
        now
      }
    }
    const agg = launchRepository.aggregateByCreator(creatorAddress, chain, now)
    return { ...agg, now }
  }
}

export const alphaScoreEngine = new AlphaScoreEngine()
