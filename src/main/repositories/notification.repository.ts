import { and, desc, eq, type SQL } from 'drizzle-orm'
import type {
  AppNotification,
  CreateNotificationInput,
  NotificationQuery
} from '@shared/types'
import type { NotificationLevel } from '@shared/constants'
import { notifications, type NotificationRow } from '@main/database/schema'
import { BaseRepository } from './base.repository'

function mapRow(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    level: row.level as NotificationLevel,
    title: row.title,
    body: row.body,
    link: row.link,
    developerId: row.developerId,
    read: row.read,
    createdAt: row.createdAt
  }
}

export class NotificationRepository extends BaseRepository {
  findAll(query: NotificationQuery = {}): AppNotification[] {
    const conditions: SQL[] = []
    if (query.level && query.level !== 'all') {
      conditions.push(eq(notifications.level, query.level))
    }
    if (query.unreadOnly) {
      conditions.push(eq(notifications.read, false))
    }
    return this.db
      .select()
      .from(notifications)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(notifications.createdAt))
      .all()
      .map(mapRow)
  }

  countUnread(): number {
    return this.db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.read, false))
      .all().length
  }

  create(input: CreateNotificationInput): AppNotification {
    const row = this.db
      .insert(notifications)
      .values({
        level: input.level,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
        developerId: input.developerId ?? null,
        read: false,
        createdAt: this.now()
      })
      .returning()
      .get()
    return mapRow(row)
  }

  markRead(id: number): void {
    this.db.update(notifications).set({ read: true }).where(eq(notifications.id, id)).run()
  }

  markAllRead(): void {
    this.db.update(notifications).set({ read: true }).where(eq(notifications.read, false)).run()
  }

  remove(id: number): void {
    this.db.delete(notifications).where(eq(notifications.id, id)).run()
  }
}

export const notificationRepository = new NotificationRepository()
