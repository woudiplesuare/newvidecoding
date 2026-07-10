import { IPC } from '@shared/types'
import type { CreateNotificationInput, NotificationQuery } from '@shared/types'
import { notificationService } from '@main/services'
import { handle } from './handler'

export function registerNotificationHandlers(): void {
  handle(IPC.notifications.list, (_e, query?: NotificationQuery) => notificationService.list(query))
  handle(IPC.notifications.create, (_e, input: CreateNotificationInput) =>
    notificationService.create(input)
  )
  handle(IPC.notifications.markRead, (_e, id: number) => notificationService.markRead(id))
  handle(IPC.notifications.markAllRead, () => notificationService.markAllRead())
  handle(IPC.notifications.remove, (_e, id: number) => notificationService.remove(id))
}
