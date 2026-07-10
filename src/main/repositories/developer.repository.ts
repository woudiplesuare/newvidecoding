import { and, asc, desc, eq, inArray, like, or, sql, type SQL } from 'drizzle-orm'
import type {
  CreateDeveloperInput,
  Developer,
  DeveloperQuery,
  DeveloperSortField,
  Tag,
  UpdateDeveloperInput
} from '@shared/types'
import type { Chain, DeveloperTier } from '@shared/constants'
import type { AppDatabase } from '@main/database/client'
import { developerTags, developers, tags, type DeveloperRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

/** The transaction handle Drizzle passes to `db.transaction(cb)`. */
type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0]

const SORT_COLUMNS: Record<DeveloperSortField, keyof DeveloperRow> = {
  name: 'name',
  alphaScore: 'alphaScore',
  tier: 'tier',
  launchCount: 'launchCount',
  successCount: 'successCount',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
}

export class DeveloperRepository extends BaseRepository {
  /** Map a raw row + its tags into the shared `Developer` shape. */
  private mapRow(row: DeveloperRow, tagList: Tag[]): Developer {
    return {
      id: row.id,
      name: row.name,
      primaryAddress: row.primaryAddress,
      chain: row.chain as Chain,
      tier: row.tier as DeveloperTier,
      alphaScore: row.alphaScore,
      monitoringEnabled: row.monitoringEnabled,
      notes: row.notes,
      launchCount: row.launchCount,
      successCount: row.successCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      tags: tagList
    }
  }

  /** Load tags for a set of developer ids in a single query. */
  private loadTagsFor(developerIds: number[]): Map<number, Tag[]> {
    const map = new Map<number, Tag[]>()
    if (developerIds.length === 0) return map

    const rows = this.db
      .select({
        developerId: developerTags.developerId,
        id: tags.id,
        name: tags.name,
        color: tags.color,
        createdAt: tags.createdAt
      })
      .from(developerTags)
      .innerJoin(tags, eq(developerTags.tagId, tags.id))
      .where(inArray(developerTags.developerId, developerIds))
      .all()

    for (const row of rows) {
      const list = map.get(row.developerId) ?? []
      list.push({ id: row.id, name: row.name, color: row.color, createdAt: row.createdAt })
      map.set(row.developerId, list)
    }
    return map
  }

  findAll(query: DeveloperQuery = {}): Developer[] {
    const conditions: SQL[] = []

    if (query.search && query.search.trim().length > 0) {
      const term = `%${query.search.trim()}%`
      conditions.push(or(like(developers.name, term), like(developers.primaryAddress, term)) as SQL)
    }
    if (query.chain && query.chain !== 'all') {
      conditions.push(eq(developers.chain, query.chain))
    }
    if (query.tier && query.tier !== 'all') {
      conditions.push(eq(developers.tier, query.tier))
    }
    if (query.monitoringEnabled !== undefined && query.monitoringEnabled !== 'all') {
      conditions.push(eq(developers.monitoringEnabled, query.monitoringEnabled))
    }
    if (query.tagId !== undefined && query.tagId !== 'all') {
      const taggedIds = this.db
        .select({ id: developerTags.developerId })
        .from(developerTags)
        .where(eq(developerTags.tagId, query.tagId))
        .all()
        .map((r) => r.id)
      if (taggedIds.length === 0) return []
      conditions.push(inArray(developers.id, taggedIds))
    }

    const sortField = query.sortField ?? 'alphaScore'
    const direction = query.sortDirection ?? 'desc'
    const column = developers[SORT_COLUMNS[sortField]]
    const orderBy = direction === 'asc' ? asc(column) : desc(column)

    const rows = this.db
      .select()
      .from(developers)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderBy)
      .all()

    const tagMap = this.loadTagsFor(rows.map((r) => r.id))
    return rows.map((row) => this.mapRow(row, tagMap.get(row.id) ?? []))
  }

  findById(id: number): Developer | null {
    const row = this.db.select().from(developers).where(eq(developers.id, id)).get()
    if (!row) return null
    const tagMap = this.loadTagsFor([id])
    return this.mapRow(row, tagMap.get(id) ?? [])
  }

  findByAddress(address: string, chain: Chain): Developer | null {
    const row = this.db
      .select()
      .from(developers)
      .where(and(eq(developers.primaryAddress, address), eq(developers.chain, chain)))
      .get()
    if (!row) return null
    const tagMap = this.loadTagsFor([row.id])
    return this.mapRow(row, tagMap.get(row.id) ?? [])
  }

  create(input: CreateDeveloperInput): Developer {
    const ts = this.now()
    const created = this.db.transaction((tx) => {
      const row = tx
        .insert(developers)
        .values({
          name: input.name,
          primaryAddress: input.primaryAddress,
          chain: input.chain,
          tier: input.tier ?? 'unrated',
          alphaScore: input.alphaScore ?? 0,
          monitoringEnabled: input.monitoringEnabled ?? false,
          notes: input.notes ?? null,
          createdAt: ts,
          updatedAt: ts
        })
        .returning()
        .get()

      this.replaceTags(tx, row.id, input.tagIds ?? [])
      return row
    })
    return this.findById(created.id) as Developer
  }

  update(id: number, input: UpdateDeveloperInput): Developer | null {
    const exists = this.db
      .select({ id: developers.id })
      .from(developers)
      .where(eq(developers.id, id))
      .get()
    if (!exists) return null

    this.db.transaction((tx) => {
      const patch: Partial<DeveloperRow> = { updatedAt: this.now() }
      if (input.name !== undefined) patch.name = input.name
      if (input.primaryAddress !== undefined) patch.primaryAddress = input.primaryAddress
      if (input.chain !== undefined) patch.chain = input.chain
      if (input.tier !== undefined) patch.tier = input.tier
      if (input.alphaScore !== undefined) patch.alphaScore = input.alphaScore
      if (input.monitoringEnabled !== undefined) patch.monitoringEnabled = input.monitoringEnabled
      if (input.notes !== undefined) patch.notes = input.notes

      tx.update(developers).set(patch).where(eq(developers.id, id)).run()

      if (input.tagIds !== undefined) {
        this.replaceTags(tx, id, input.tagIds)
      }
    })

    return this.findById(id)
  }

  setMonitoring(id: number, enabled: boolean): Developer | null {
    const row = this.db
      .update(developers)
      .set({ monitoringEnabled: enabled, updatedAt: this.now() })
      .where(eq(developers.id, id))
      .returning()
      .get()
    if (!row) return null
    const tagMap = this.loadTagsFor([id])
    return this.mapRow(row, tagMap.get(id) ?? [])
  }

  remove(id: number): void {
    this.db.delete(developers).where(eq(developers.id, id)).run()
  }

  /** Atomically bump the denormalised launch/success counters. */
  incrementCounts(id: number, launchDelta: number, successDelta = 0): void {
    this.db
      .update(developers)
      .set({
        launchCount: sql`${developers.launchCount} + ${launchDelta}`,
        successCount: sql`${developers.successCount} + ${successDelta}`,
        updatedAt: this.now()
      })
      .where(eq(developers.id, id))
      .run()
  }

  count(): number {
    return this.db.select({ id: developers.id }).from(developers).all().length
  }

  countMonitored(): number {
    return this.db
      .select({ id: developers.id })
      .from(developers)
      .where(eq(developers.monitoringEnabled, true))
      .all().length
  }

  /** Replace the tag associations for a developer within a transaction. */
  private replaceTags(tx: Tx, developerId: number, tagIds: number[]): void {
    tx.delete(developerTags).where(eq(developerTags.developerId, developerId)).run()
    if (tagIds.length === 0) return
    tx.insert(developerTags)
      .values(tagIds.map((tagId) => ({ developerId, tagId })))
      .run()
  }
}

export const developerRepository = new DeveloperRepository()
