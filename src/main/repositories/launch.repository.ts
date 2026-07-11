import { desc, eq, gte, and, lt, inArray, sql } from 'drizzle-orm'
import type {
  CreateLaunchInput,
  Launch,
  LaunchStatus,
  LaunchVerdict,
  ScoreFactor
} from '@shared/types'
import type { Chain } from '@shared/constants'
import { developers, launches, type LaunchRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

/** Parse a JSON column defensively — corrupt rows degrade to an empty array. */
function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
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
    bondingCurveAddress: row.bondingCurveAddress,
    status: row.status as LaunchStatus,
    marketCapUsd: row.marketCapUsd,
    liquidityUsd: row.liquidityUsd,
    alphaScore: row.alphaScore,
    scoreBreakdown: parseJsonArray<ScoreFactor>(row.scoreBreakdown),
    verdict: (row.verdict as LaunchVerdict | null) ?? null,
    verdictReasons: parseJsonArray<string>(row.verdictReasons),
    marketCapSol: row.marketCapSol,
    solRaised: row.solRaised,
    curveProgress: row.curveProgress,
    tokenSupply: row.tokenSupply,
    marketUpdatedAt: row.marketUpdatedAt,
    launchedAt: row.launchedAt,
    detectedAt: row.detectedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

/** Aggregated creator history, computed entirely from persisted launches. */
export interface CreatorAggregate {
  totalLaunches: number
  launches24h: number
  launches7d: number
  graduatedLaunches: number
  ruggedLaunches: number
  firstSeenAt: number | null
  lastSeenAt: number | null
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Fields decoded from the on-chain bonding curve for a market refresh. */
export interface MarketUpdate {
  marketCapSol: number | null
  /** Curve market cap × cached live SOL/USD price; null when no quote exists. */
  marketCapUsd: number | null
  solRaised: number | null
  curveProgress: number | null
  tokenSupply: number | null
  graduated: boolean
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

  findById(id: number): Launch | null {
    const row = this.db.select().from(launches).where(eq(launches.id, id)).get()
    return row ? mapRow(row) : null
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

  /** All launches by a creator wallet, newest first. */
  findByCreator(creatorAddress: string, chain: Chain, limit = 50): Launch[] {
    return this.db
      .select()
      .from(launches)
      .where(and(eq(launches.creatorAddress, creatorAddress), eq(launches.chain, chain)))
      .orderBy(desc(launches.detectedAt))
      .limit(limit)
      .all()
      .map(mapRow)
  }

  /**
   * Aggregate a creator's launch history in a single SQL pass.
   *
   * `before` bounds the window: only launches recorded strictly before that
   * instant count, so a launch being scored never feeds its own score. Rolling
   * 24h/7d windows are anchored to the same instant, making the result
   * reproducible for any historical point in time.
   */
  aggregateByCreator(creatorAddress: string, chain: Chain, before: number): CreatorAggregate {
    const row = this.db
      .select({
        total: sql<number>`count(*)`,
        last24h: sql<number>`sum(case when ${launches.detectedAt} >= ${before - DAY_MS} then 1 else 0 end)`,
        last7d: sql<number>`sum(case when ${launches.detectedAt} >= ${before - 7 * DAY_MS} then 1 else 0 end)`,
        graduated: sql<number>`sum(case when ${launches.status} = 'graduated' then 1 else 0 end)`,
        rugged: sql<number>`sum(case when ${launches.status} = 'rugged' then 1 else 0 end)`,
        firstSeen: sql<number | null>`min(coalesce(${launches.launchedAt}, ${launches.detectedAt}))`,
        lastSeen: sql<number | null>`max(coalesce(${launches.launchedAt}, ${launches.detectedAt}))`
      })
      .from(launches)
      .where(
        and(
          eq(launches.creatorAddress, creatorAddress),
          eq(launches.chain, chain),
          lt(launches.detectedAt, before)
        )
      )
      .get()

    return {
      totalLaunches: row?.total ?? 0,
      launches24h: row?.last24h ?? 0,
      launches7d: row?.last7d ?? 0,
      graduatedLaunches: row?.graduated ?? 0,
      ruggedLaunches: row?.rugged ?? 0,
      firstSeenAt: row?.firstSeen ?? null,
      lastSeenAt: row?.lastSeen ?? null
    }
  }

  /**
   * Launches whose bonding curve is worth refreshing: recent, on Solana, not
   * yet graduated/dead, with a known curve address.
   */
  findMarketRefreshCandidates(sinceEpochMs: number, limit = 100): Launch[] {
    return this.db
      .select()
      .from(launches)
      .where(
        and(
          eq(launches.chain, 'solana'),
          gte(launches.detectedAt, sinceEpochMs),
          inArray(launches.status, ['detected', 'live'])
        )
      )
      .orderBy(desc(launches.detectedAt))
      .limit(limit)
      .all()
      .map(mapRow)
      .filter((l) => l.bondingCurveAddress != null)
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
        bondingCurveAddress: input.bondingCurveAddress ?? null,
        status: input.status ?? 'detected',
        marketCapUsd: input.marketCapUsd ?? null,
        liquidityUsd: input.liquidityUsd ?? null,
        alphaScore: input.alphaScore ?? 0,
        scoreBreakdown: input.scoreBreakdown ? JSON.stringify(input.scoreBreakdown) : null,
        verdict: input.verdict ?? null,
        verdictReasons: input.verdictReasons ? JSON.stringify(input.verdictReasons) : null,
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

  /** Persist a decoded bonding-curve snapshot for a launch. */
  updateMarket(id: number, update: MarketUpdate): Launch | null {
    const ts = this.now()
    const row = this.db
      .update(launches)
      .set({
        marketCapSol: update.marketCapSol,
        marketCapUsd: update.marketCapUsd,
        solRaised: update.solRaised,
        curveProgress: update.curveProgress,
        tokenSupply: update.tokenSupply,
        marketUpdatedAt: ts,
        updatedAt: ts,
        ...(update.graduated ? { status: 'graduated' as LaunchStatus } : {})
      })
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
