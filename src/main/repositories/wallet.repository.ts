import { and, eq } from 'drizzle-orm'
import type { CreateWalletInput, UpdateWalletInput, Wallet } from '@shared/types'
import type { Chain } from '@shared/constants'
import { wallets, type WalletRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

function mapRow(row: WalletRow): Wallet {
  return {
    id: row.id,
    developerId: row.developerId,
    address: row.address,
    chain: row.chain as Chain,
    label: row.label,
    clusterConfidence: row.clusterConfidence,
    isPrimary: row.isPrimary,
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export class WalletRepository extends BaseRepository {
  findAll(): Wallet[] {
    return this.db.select().from(wallets).all().map(mapRow)
  }

  findByDeveloper(developerId: number): Wallet[] {
    return this.db
      .select()
      .from(wallets)
      .where(eq(wallets.developerId, developerId))
      .all()
      .map(mapRow)
  }

  findByAddress(address: string, chain: Chain): Wallet | null {
    const row = this.db
      .select()
      .from(wallets)
      .where(and(eq(wallets.address, address), eq(wallets.chain, chain)))
      .get()
    return row ? mapRow(row) : null
  }

  create(input: CreateWalletInput): Wallet {
    const ts = this.now()
    const row = this.db
      .insert(wallets)
      .values({
        developerId: input.developerId ?? null,
        address: input.address,
        chain: input.chain,
        label: input.label ?? null,
        clusterConfidence: input.clusterConfidence ?? 0,
        isPrimary: input.isPrimary ?? false,
        firstSeenAt: ts,
        lastSeenAt: ts,
        createdAt: ts,
        updatedAt: ts
      })
      .returning()
      .get()
    return mapRow(row)
  }

  update(id: number, input: UpdateWalletInput): Wallet | null {
    const patch: Partial<WalletRow> = { updatedAt: this.now() }
    if (input.developerId !== undefined) patch.developerId = input.developerId
    if (input.label !== undefined) patch.label = input.label
    if (input.clusterConfidence !== undefined) patch.clusterConfidence = input.clusterConfidence
    if (input.isPrimary !== undefined) patch.isPrimary = input.isPrimary
    if (input.lastSeenAt !== undefined) patch.lastSeenAt = input.lastSeenAt

    const row = this.db.update(wallets).set(patch).where(eq(wallets.id, id)).returning().get()
    return row ? mapRow(row) : null
  }

  remove(id: number): void {
    this.db.delete(wallets).where(eq(wallets.id, id)).run()
  }
}

export const walletRepository = new WalletRepository()
