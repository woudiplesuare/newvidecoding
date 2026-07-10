import {
  ALPHA_SCORE_MAX,
  ALPHA_SCORE_MIN,
  CHAINS,
  DEVELOPER_TIERS,
  type Chain,
  type DeveloperTier
} from '@shared/constants'
import type {
  CreateDeveloperInput,
  Developer,
  DeveloperQuery,
  UpdateDeveloperInput
} from '@shared/types'
import { developerRepository, historyRepository } from '@main/repositories'
import { notificationService } from './notification.service'
import { createLogger } from '@main/lib/logger'

const log = createLogger('DeveloperService')

/** Domain-level validation error surfaced to the renderer with a clean message. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

function clampScore(score: number): number {
  if (Number.isNaN(score)) return ALPHA_SCORE_MIN
  return Math.min(ALPHA_SCORE_MAX, Math.max(ALPHA_SCORE_MIN, score))
}

function assertChain(chain: string): asserts chain is Chain {
  if (!CHAINS.includes(chain as Chain)) {
    throw new ValidationError(`Unsupported chain: ${chain}`)
  }
}

function assertTier(tier: string): asserts tier is DeveloperTier {
  if (!DEVELOPER_TIERS.includes(tier as DeveloperTier)) {
    throw new ValidationError(`Unknown tier: ${tier}`)
  }
}

/**
 * Business logic for developers: validation, de-duplication, audit logging and
 * side effects (e.g. a welcome notification). All persistence is delegated to
 * the repository so this layer stays framework-agnostic and testable.
 */
export class DeveloperService {
  list(query?: DeveloperQuery): Developer[] {
    return developerRepository.findAll(query)
  }

  get(id: number): Developer | null {
    return developerRepository.findById(id)
  }

  create(input: CreateDeveloperInput): Developer {
    const name = input.name?.trim()
    const primaryAddress = input.primaryAddress?.trim()

    if (!name) throw new ValidationError('Developer name is required.')
    if (!primaryAddress) throw new ValidationError('A primary wallet address is required.')
    assertChain(input.chain)
    if (input.tier) assertTier(input.tier)

    const existing = developerRepository.findByAddress(primaryAddress, input.chain)
    if (existing) {
      throw new ValidationError(
        `A developer with address ${primaryAddress} already exists on ${input.chain}.`
      )
    }

    const developer = developerRepository.create({
      ...input,
      name,
      primaryAddress,
      alphaScore: clampScore(input.alphaScore ?? 0)
    })

    historyRepository.append({
      action: 'developer.created',
      entityType: 'developer',
      entityId: developer.id,
      metadata: { chain: developer.chain, tier: developer.tier },
      message: `Added developer "${developer.name}"`
    })

    notificationService.create({
      level: 'success',
      title: 'Developer added',
      body: `${developer.name} is now on your watchlist.`,
      link: `/developers`,
      developerId: developer.id
    })

    log.info('Developer created', { id: developer.id, name: developer.name })
    return developer
  }

  update(id: number, input: UpdateDeveloperInput): Developer {
    const current = developerRepository.findById(id)
    if (!current) throw new ValidationError(`Developer ${id} not found.`)

    const name = input.name?.trim()
    const primaryAddress = input.primaryAddress?.trim()
    if (input.name !== undefined && !name) throw new ValidationError('Developer name is required.')
    if (input.primaryAddress !== undefined && !primaryAddress) {
      throw new ValidationError('A primary wallet address is required.')
    }
    if (input.chain) assertChain(input.chain)
    if (input.tier) assertTier(input.tier)

    const targetAddress = primaryAddress ?? current.primaryAddress
    const targetChain = input.chain ?? current.chain
    const clash = developerRepository.findByAddress(targetAddress, targetChain)
    if (clash && clash.id !== id) {
      throw new ValidationError(
        `Another developer already uses address ${targetAddress} on ${targetChain}.`
      )
    }

    const updated = developerRepository.update(id, {
      ...input,
      ...(name !== undefined ? { name } : {}),
      ...(primaryAddress !== undefined ? { primaryAddress } : {}),
      ...(input.alphaScore !== undefined ? { alphaScore: clampScore(input.alphaScore) } : {})
    })
    if (!updated) throw new ValidationError(`Developer ${id} not found.`)

    historyRepository.append({
      action: 'developer.updated',
      entityType: 'developer',
      entityId: id,
      message: `Updated developer "${updated.name}"`
    })
    log.info('Developer updated', { id })
    return updated
  }

  remove(id: number): void {
    const current = developerRepository.findById(id)
    if (!current) throw new ValidationError(`Developer ${id} not found.`)

    developerRepository.remove(id)
    historyRepository.append({
      action: 'developer.deleted',
      entityType: 'developer',
      entityId: id,
      message: `Deleted developer "${current.name}"`
    })
    log.info('Developer removed', { id })
  }

  setMonitoring(id: number, enabled: boolean): Developer {
    const updated = developerRepository.setMonitoring(id, enabled)
    if (!updated) throw new ValidationError(`Developer ${id} not found.`)

    historyRepository.append({
      action: enabled ? 'developer.monitoring.enabled' : 'developer.monitoring.disabled',
      entityType: 'developer',
      entityId: id,
      message: `${enabled ? 'Enabled' : 'Disabled'} monitoring for "${updated.name}"`
    })
    log.info('Developer monitoring toggled', { id, enabled })
    return updated
  }
}

export const developerService = new DeveloperService()
