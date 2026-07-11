import { desc, eq, gte, and } from 'drizzle-orm'
import type { CreateLaunchInput, Launch, LaunchStatus } from '@shared/types'
import type { Chain } from '@shared/constants'
import { developers, launches, type LaunchRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

function mapRow(row: LaunchRow): Launch {
  return {
    id: row.id,
    developerId: row.developerId,
    tokenAddress: row.tokenAddress,
    chain: row.chain as Chain,
    name: row.name,
    symbol: row.symbol,
    creatorAddress: row.creatorAddress,
    signature: row.signature,
    metadataUri: row.metadataUri,
    status: row.status as LaunchStatus,
    marketCapUsd: row.marketCapUsd,
    liquidityUsd: row.liquidityUsd,
    alphaScore: row.alphaScore,
    launchedAt: row.launchedAt,
    detectedAt: row.detectedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export class LaunchRepository extends BaseRepository {
  findAll(limit = 100): Launch[] {
    return this.db
      .select()
      .from(launches)
      .orderBy(desc(launches.detectedAt))
      .limit(limit)
      .all()
      .map(mapRow)
  }

  /** Recent launches joined with the owning developer's name for list views. */
  findAllDetailed(limit = 100): Launch[] {
    const rows = this.db
      .select({ launch: launches, developerName: developers.name })
      .from(launches)
      .leftJoin(developers, eq(launches.developerId, developers.id))
      .orderBy(desc(launches.detectedAt))
      .limit(limit)
      .all()
    return rows.map((r) => ({ ...mapRow(r.launch), developerName: r.developerName }))
  }

  findByToken(tokenAddress: string, chain: Chain): Launch | null {
    const row = this.db
      .select()
      .from(launches)
      .where(and(eq(launches.tokenAddress, tokenAddress), eq(launches.chain, chain)))
      .get()
    return row ? mapRow(row) : null
  }

  findByDeveloper(developerId: number): Launch[] {
    return this.db
      .select()
      .from(launches)
      .where(eq(launches.developerId, developerId))
      .orderBy(desc(launches.detectedAt))
      .all()
      .map(mapRow)
  }

  countSince(sinceEpochMs: number): number {
    return this.db.select({ id: launches.id }).from(launches).where(gte(launches.detectedAt, sinceEpochMs)).all()
      .length
  }

  count(): number {
    return this.db.select({ id: launches.id }).from(launches).all().length
  }

  create(input: CreateLaunchInput): Launch {
    const ts = this.now()
    const row = this.db
      .insert(launches)
      .values({
        developerId: input.developerId ?? null,
        tokenAddress: input.tokenAddress,
        chain: input.chain,
        name: input.name,
        symbol: input.symbol,
        creatorAddress: input.creatorAddress ?? null,
        signature: input.signature ?? null,
        metadataUri: input.metadataUri ?? null,
        status: input.status ?? 'detected',
        marketCapUsd: input.marketCapUsd ?? null,
        liquidityUsd: input.liquidityUsd ?? null,
        alphaScore: input.alphaScore ?? 0,
        launchedAt: input.launchedAt ?? null,
        detectedAt: ts,
        createdAt: ts,
        updatedAt: ts
      })
      .returning()
      .get()
    return mapRow(row)
  }

  updateStatus(id: number, status: LaunchStatus): Launch | null {
    const row = this.db
      .update(launches)
      .set({ status, updatedAt: this.now() })
      .where(eq(launches.id, id))
      .returning()
      .get()
    return row ? mapRow(row) : null
  }

  remove(id: number): void {
    this.db.delete(launches).where(eq(launches.id, id)).run()
  }
}

export const launchRepository = new LaunchRepository()
