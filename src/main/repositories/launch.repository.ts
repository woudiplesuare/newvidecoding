import { desc, eq, gte, and, isNotNull, isNull, or, sql } from 'drizzle-orm'
import type { CreateLaunchInput, CreatorSummary, Launch, LaunchStatus } from '@shared/types'
import type { Chain } from '@shared/constants'
import { developers, launches, type LaunchRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

const DAY_MS = 24 * 60 * 60 * 1000

/** Local-midnight bucket key for a timestamp. */
function startOfDay(epochMs: number): number {
  const d = new Date(epochMs)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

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

  /**
   * Recent launches joined with the owning developer's name for list views.
   * Launches recorded before their creator was tracked have no `developerId`,
   * so those fall back to matching the creator wallet — a developer tracked
   * *after* a launch still gets named retroactively.
   */
  findAllDetailed(limit = 100): Launch[] {
    const rows = this.db
      .select({ launch: launches, developerName: developers.name })
      .from(launches)
      .leftJoin(
        developers,
        or(
          eq(launches.developerId, developers.id),
          and(
            isNull(launches.developerId),
            eq(launches.creatorAddress, developers.primaryAddress),
            eq(launches.chain, developers.chain)
          )
        )
      )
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

  /**
   * Aggregate real creator wallets discovered from recorded launches, most
   * recently active first. Joined against `developers` so the UI can tell
   * which creators are already tracked.
   */
  creatorSummaries(limit = 50): CreatorSummary[] {
    const rows = this.db
      .select({
        address: launches.creatorAddress,
        chain: launches.chain,
        launchCount: sql<number>`count(*)`,
        firstSeenAt: sql<number>`min(${launches.detectedAt})`,
        lastSeenAt: sql<number>`max(${launches.detectedAt})`,
        lastSymbol: sql<string | null>`(
          select l2.symbol from launches l2
          where l2.creator_address = ${launches.creatorAddress} and l2.chain = ${launches.chain}
          order by l2.detected_at desc limit 1
        )`,
        developerId: developers.id,
        developerName: developers.name
      })
      .from(launches)
      .leftJoin(
        developers,
        and(
          eq(developers.primaryAddress, launches.creatorAddress),
          eq(developers.chain, launches.chain)
        )
      )
      .where(isNotNull(launches.creatorAddress))
      .groupBy(launches.creatorAddress, launches.chain)
      .orderBy(desc(sql`max(${launches.detectedAt})`))
      .limit(limit)
      .all()

    return rows.map((r) => ({
      address: r.address as string,
      chain: r.chain as Chain,
      launchCount: Number(r.launchCount),
      firstSeenAt: Number(r.firstSeenAt),
      lastSeenAt: Number(r.lastSeenAt),
      lastSymbol: r.lastSymbol ?? null,
      developerId: r.developerId ?? null,
      developerName: r.developerName ?? null
    }))
  }

  /**
   * Real per-day launch aggregates (count + average alpha) derived straight
   * from the `launches` table. Buckets are local-midnight epoch-ms keys.
   */
  dailyStats(days = 14): Array<{ bucketStart: number; count: number; avgAlpha: number }> {
    const since = startOfDay(Date.now()) - (days - 1) * DAY_MS
    const rows = this.db
      .select({ detectedAt: launches.detectedAt, alphaScore: launches.alphaScore })
      .from(launches)
      .where(gte(launches.detectedAt, since))
      .all()

    const buckets = new Map<number, { count: number; alphaSum: number }>()
    for (const row of rows) {
      const key = startOfDay(row.detectedAt)
      const bucket = buckets.get(key) ?? { count: 0, alphaSum: 0 }
      bucket.count += 1
      bucket.alphaSum += row.alphaScore
      buckets.set(key, bucket)
    }

    const out: Array<{ bucketStart: number; count: number; avgAlpha: number }> = []
    for (let i = 0; i < days; i++) {
      const key = since + i * DAY_MS
      const bucket = buckets.get(key)
      out.push({
        bucketStart: key,
        count: bucket?.count ?? 0,
        avgAlpha: bucket ? Math.round((bucket.alphaSum / bucket.count) * 100) / 100 : 0
      })
    }
    return out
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
