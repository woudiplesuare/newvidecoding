import { and, asc, avg, eq } from 'drizzle-orm'
import type { CreateStatisticInput, Statistic } from '@shared/types'
import { developers, statistics, type StatisticRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

function mapRow(row: StatisticRow): Statistic {
  return {
    id: row.id,
    metric: row.metric,
    scope: row.scope,
    value: row.value,
    capturedAt: row.capturedAt,
    createdAt: row.createdAt
  }
}

export class StatisticRepository extends BaseRepository {
  findByMetric(metric: string): Statistic[] {
    return this.db
      .select()
      .from(statistics)
      .where(eq(statistics.metric, metric))
      .orderBy(asc(statistics.capturedAt))
      .all()
      .map(mapRow)
  }

  record(input: CreateStatisticInput): Statistic {
    const row = this.db
      .insert(statistics)
      .values({
        metric: input.metric,
        scope: input.scope ?? null,
        value: input.value,
        capturedAt: input.capturedAt ?? this.now(),
        createdAt: this.now()
      })
      .returning()
      .get()
    return mapRow(row)
  }

  /** Average of the cached alpha scores across all developers (0 when empty). */
  averageDeveloperAlphaScore(): number {
    const row = this.db.select({ value: avg(developers.alphaScore) }).from(developers).get()
    const value = row?.value
    return value == null ? 0 : Math.round(Number(value) * 100) / 100
  }

  clearMetric(metric: string, scope?: string): void {
    const condition = scope
      ? and(eq(statistics.metric, metric), eq(statistics.scope, scope))
      : eq(statistics.metric, metric)
    this.db.delete(statistics).where(condition).run()
  }
}

export const statisticRepository = new StatisticRepository()
