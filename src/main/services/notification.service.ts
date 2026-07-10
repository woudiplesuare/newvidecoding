import { Notification as ElectronNotification } from 'electron'
import type {
  AppNotification,
  CreateNotificationInput,
  NotificationQuery
} from '@shared/types'
import { notificationRepository, historyRepository } from '@main/repositories'
import { settingsService } from './settings.service'
import { createLogger } from '@main/lib/logger'

const log = createLogger('NotificationService')

/**
 * Owns creation and lifecycle of in-app notifications. When the user has enabled
 * desktop notifications (and the OS supports them) a native toast is fired in
 * addition to persisting the record.
 */
export class NotificationService {
  list(query?: NotificationQuery): AppNotification[] {
    return notificationRepository.findAll(query)
  }

  countUnread(): number {
    return notificationRepository.countUnread()
  }

  create(input: CreateNotificationInput): AppNotification {
    const notification = notificationRepository.create(input)

    historyRepository.append({
      action: 'notification.created',
      entityType: 'notification',
      entityId: notification.id,
      message: notification.title
    })

    this.maybeShowDesktop(notification)
    log.debug('Notification created', { id: notification.id, level: notification.level })
    return notification
  }

  markRead(id: number): void {
    notificationRepository.markRead(id)
  }

  markAllRead(): void {
    notificationRepository.markAllRead()
  }

  remove(id: number): void {
    notificationRepository.remove(id)
  }

  /**
   * Fire a native OS notification if enabled and supported. Only warning and
   * critical alerts become toasts — the live Pump.fun feed generates a steady
   * stream of info-level launch notifications that stay in-app.
   */
  private maybeShowDesktop(notification: AppNotification): void {
    try {
      if (notification.level !== 'warning' && notification.level !== 'critical') return
      const settings = settingsService.getAll()
      if (!settings.enableDesktopNotifications) return
      if (!ElectronNotification.isSupported()) return

      const toast = new ElectronNotification({
        title: notification.title,
        body: notification.body ?? ''
      })
      toast.show()
    } catch (error) {
      log.warn('Failed to show desktop notification', error)
    }
  }
}

export const notificationService = new NotificationService()
