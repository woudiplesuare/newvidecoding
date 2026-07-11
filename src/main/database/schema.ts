import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core'

/**
 * Single source of truth for the SQLite schema.
 *
 * Conventions:
 *  - Timestamps are stored as epoch-millisecond integers (`integer`), defaulting
 *    to `unixepoch() * 1000` so they are consistent regardless of the writer.
 *  - Booleans are stored as `integer` with `{ mode: 'boolean' }`.
 *  - Enum-like columns are plain `text` validated at the service layer against
 *    the shared constants, keeping migrations simple and future-proof.
 */

const now = sql`(unixepoch() * 1000)`

// ---------------------------------------------------------------------------
// Developers
// ---------------------------------------------------------------------------
export const developers = sqliteTable(
  'developers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    primaryAddress: text('primary_address').notNull(),
    chain: text('chain').notNull().default('solana'),
    tier: text('tier').notNull().default('unrated'),
    alphaScore: real('alpha_score').notNull().default(0),
    monitoringEnabled: integer('monitoring_enabled', { mode: 'boolean' })
      .notNull()
      .default(false),
    notes: text('notes'),
    launchCount: integer('launch_count').notNull().default(0),
    successCount: integer('success_count').notNull().default(0),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now)
  },
  (t) => ({
    addressIdx: uniqueIndex('developers_address_chain_idx').on(t.primaryAddress, t.chain),
    tierIdx: index('developers_tier_idx').on(t.tier),
    alphaIdx: index('developers_alpha_idx').on(t.alphaScore)
  })
)

// ---------------------------------------------------------------------------
// Wallets
// ---------------------------------------------------------------------------
export const wallets = sqliteTable(
  'wallets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    developerId: integer('developer_id').references(() => developers.id, {
      onDelete: 'set null'
    }),
    address: text('address').notNull(),
    chain: text('chain').notNull().default('solana'),
    label: text('label'),
    clusterConfidence: real('cluster_confidence').notNull().default(0),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
    firstSeenAt: integer('first_seen_at'),
    lastSeenAt: integer('last_seen_at'),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now)
  },
  (t) => ({
    addressIdx: uniqueIndex('wallets_address_chain_idx').on(t.address, t.chain),
    developerIdx: index('wallets_developer_idx').on(t.developerId)
  })
)

// ---------------------------------------------------------------------------
// Launches
// ---------------------------------------------------------------------------
export const launches = sqliteTable(
  'launches',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    developerId: integer('developer_id').references(() => developers.id, {
      onDelete: 'set null'
    }),
    tokenAddress: text('token_address').notNull(),
    chain: text('chain').notNull().default('solana'),
    name: text('name').notNull(),
    symbol: text('symbol').notNull(),
    /** Wallet that created the token (the on-chain creator, e.g. Pump.fun `user`). */
    creatorAddress: text('creator_address'),
    /** Transaction signature of the create instruction that launched the token. */
    signature: text('signature'),
    /** Off-chain metadata URI attached to the token, when the source exposes one. */
    metadataUri: text('metadata_uri'),
    /** Pump.fun bonding-curve account for the token, when known. */
    bondingCurveAddress: text('bonding_curve_address'),
    status: text('status').notNull().default('detected'),
    marketCapUsd: real('market_cap_usd'),
    liquidityUsd: real('liquidity_usd'),
    alphaScore: real('alpha_score').notNull().default(0),
    /** JSON array of `{ label, points }` factors composing the score. */
    scoreBreakdown: text('score_breakdown'),
    /** Deterministic trading verdict: good | watch | ignore | high_risk. */
    verdict: text('verdict'),
    /** JSON array of human-readable facts backing the verdict. */
    verdictReasons: text('verdict_reasons'),
    /** On-chain bonding-curve market state (decoded, never estimated). */
    marketCapSol: real('market_cap_sol'),
    solRaised: real('sol_raised'),
    curveProgress: real('curve_progress'),
    tokenSupply: real('token_supply'),
    marketUpdatedAt: integer('market_updated_at'),
    launchedAt: integer('launched_at'),
    detectedAt: integer('detected_at').notNull().default(now),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now)
  },
  (t) => ({
    tokenIdx: uniqueIndex('launches_token_chain_idx').on(t.tokenAddress, t.chain),
    creatorIdx: index('launches_creator_idx').on(t.creatorAddress),
    developerIdx: index('launches_developer_idx').on(t.developerId),
    statusIdx: index('launches_status_idx').on(t.status),
    detectedIdx: index('launches_detected_idx').on(t.detectedAt)
  })
)

// ---------------------------------------------------------------------------
// Statistics (metric snapshots)
// ---------------------------------------------------------------------------
export const statistics = sqliteTable(
  'statistics',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    metric: text('metric').notNull(),
    scope: text('scope'),
    value: real('value').notNull().default(0),
    capturedAt: integer('captured_at').notNull().default(now),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => ({
    metricIdx: index('statistics_metric_idx').on(t.metric),
    capturedIdx: index('statistics_captured_idx').on(t.capturedAt)
  })
)

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
export const notifications = sqliteTable(
  'notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    level: text('level').notNull().default('info'),
    title: text('title').notNull(),
    body: text('body'),
    link: text('link'),
    developerId: integer('developer_id').references(() => developers.id, {
      onDelete: 'set null'
    }),
    read: integer('read', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => ({
    readIdx: index('notifications_read_idx').on(t.read),
    createdIdx: index('notifications_created_idx').on(t.createdAt)
  })
)

// ---------------------------------------------------------------------------
// Settings (key/value)
// ---------------------------------------------------------------------------
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull().default(now)
})

// ---------------------------------------------------------------------------
// History (audit log)
// ---------------------------------------------------------------------------
export const history = sqliteTable(
  'history',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    action: text('action').notNull(),
    entityType: text('entity_type'),
    entityId: integer('entity_id'),
    metadata: text('metadata'),
    message: text('message').notNull(),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => ({
    actionIdx: index('history_action_idx').on(t.action),
    createdIdx: index('history_created_idx').on(t.createdAt)
  })
)

// ---------------------------------------------------------------------------
// Tags + Developer<->Tag join table
// ---------------------------------------------------------------------------
export const tags = sqliteTable(
  'tags',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    color: text('color').notNull().default('brand'),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => ({
    nameIdx: uniqueIndex('tags_name_idx').on(t.name)
  })
)

export const developerTags = sqliteTable(
  'developer_tags',
  {
    developerId: integer('developer_id')
      .notNull()
      .references(() => developers.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' })
  },
  (t) => ({
    pk: primaryKey({ columns: [t.developerId, t.tagId] }),
    tagIdx: index('developer_tags_tag_idx').on(t.tagId)
  })
)

// Convenient grouped export for migrations / seed / drizzle client.
export const schema = {
  developers,
  wallets,
  launches,
  statistics,
  notifications,
  settings,
  history,
  tags,
  developerTags
}

export type DeveloperRow = typeof developers.$inferSelect
export type WalletRow = typeof wallets.$inferSelect
export type LaunchRow = typeof launches.$inferSelect
export type StatisticRow = typeof statistics.$inferSelect
export type NotificationRow = typeof notifications.$inferSelect
export type SettingRow = typeof settings.$inferSelect
export type HistoryRow = typeof history.$inferSelect
export type TagRow = typeof tags.$inferSelect
