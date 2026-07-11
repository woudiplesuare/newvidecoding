import type { AppNotification, CreateNotificationInput, Launch } from '@shared/types'
import { IPC } from '@shared/types'
import { developerRepository, launchRepository, historyRepository } from '@main/repositories'
import { notificationService } from './notification.service'
import { settingsService } from './settings.service'
import { broadcast } from '@main/lib/events'
import type { DetectedLaunchEvent } from '@main/engines/blockchain/blockchain.connector'
import { alphaScoreEngine } from '@main/engines/alpha-score/alpha-score.engine'
import type { LaunchAssessment } from '@main/engines/alpha-score/alpha-score.engine'
import { createLogger } from '@main/lib/logger'

const log = createLogger('LaunchService')

/** Shorten a wallet address for human-facing copy (e.g. `4k3D…Cf9x`). */
function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address
}

/**
 * Turns a raw {@link DetectedLaunchEvent} into a persisted, scored and
 * announced launch. This is the heart of the monitoring pipeline:
 *
 *   detect → de-duplicate → score from history → persist → notify → broadcast
 *
 * The score and verdict are computed by the deterministic creator-history
 * model *before* the launch is inserted, so the launch never feeds its own
 * score and the assessment is reproducible from stored data alone.
 *
 * De-duplication is keyed on `(tokenAddress, chain)` so re-observing the same
 * token (a very real possibility with polling) is a no-op.
 */
export class LaunchService {
  list(limit = 100): Launch[] {
    return launchRepository.findAllDetailed(limit)
  }

  get(id: number): Launch | null {
    return launchRepository.findById(id)
  }

  /** Record a detected launch. Returns the persisted launch, or null if it was a duplicate. */
  record(event: DetectedLaunchEvent): Launch | null {
    const existing = launchRepository.findByToken(event.tokenAddress, event.chain)
    if (existing) {
      log.debug('Ignoring duplicate launch', { token: event.tokenAddress, chain: event.chain })
      return null
    }

    // Deterministic assessment from the creator's persisted history only.
    const assessment = alphaScoreEngine.assessLaunch(
      event.developerAddress,
      event.chain,
      Date.now()
    )

    const launch = launchRepository.create({
      developerId: event.developerId,
      tokenAddress: event.tokenAddress,
      chain: event.chain,
      name: event.name,
      symbol: event.symbol,
      creatorAddress: event.developerAddress,
      signature: event.signature ?? null,
      metadataUri: event.metadataUri ?? null,
      bondingCurveAddress: event.bondingCurve ?? null,
      status: 'live',
      marketCapUsd: event.marketCapUsd,
      liquidityUsd: event.liquidityUsd,
      alphaScore: assessment.score,
      scoreBreakdown: assessment.breakdown,
      verdict: assessment.verdict,
      verdictReasons: assessment.verdictReasons,
      launchedAt: event.timestamp
    })

    if (event.developerId != null) {
      developerRepository.incrementCounts(event.developerId, 1)
    }

    historyRepository.append({
      action: 'launch.detected',
      entityType: 'launch',
      entityId: launch.id,
      metadata: {
        chain: event.chain,
        symbol: event.symbol,
        alphaScore: assessment.score,
        verdict: assessment.verdict,
        mint: event.tokenAddress,
        creator: event.developerAddress,
        signature: event.signature ?? null
      },
      message: `Detected launch ${event.symbol} by ${event.developerName ?? shortAddress(event.developerAddress)}`
    })

    const notification = this.notifyFor(event, assessment)

    // Enrich with the developer name so live-pushed rows match list-query rows.
    const enriched: Launch = { ...launch, developerName: event.developerName }

    // Push to any open windows so the UI updates without polling.
    broadcast(IPC.events.launch, enriched)
    if (notification) broadcast(IPC.events.notification, notification)
    broadcast(IPC.events.change)

    log.info('Launch recorded', {
      id: launch.id,
      symbol: launch.symbol,
      score: assessment.score,
      verdict: assessment.verdict
    })
    return enriched
  }

  /** Create an appropriately-severe notification for a newly detected launch. */
  private notifyFor(
    event: DetectedLaunchEvent,
    assessment: LaunchAssessment
  ): AppNotification | null {
    const { alphaScoreThreshold } = settingsService.getAll()
    const highSignal = assessment.score >= alphaScoreThreshold || assessment.verdict === 'good'

    const payload: CreateNotificationInput = {
      level: highSignal ? 'critical' : 'info',
      title: highSignal ? `High-alpha launch: ${event.symbol}` : `New launch: ${event.symbol}`,
      body: `${event.developerName ?? shortAddress(event.developerAddress)} launched ${event.name} (${event.symbol}) on ${event.chain} · score ${assessment.score} · ${assessment.verdict.replace('_', ' ')}`,
      link: '/launches',
      developerId: event.developerId
    }
    return notificationService.create(payload)
  }
}

export const launchService = new LaunchService()
