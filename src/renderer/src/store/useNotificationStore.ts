import { create } from 'zustand'
import type { AppNotification } from '@shared/types'
import { api } from '@renderer/lib/api'

interface NotificationState {
  notifications: AppNotification[]
  unreadCount: number
  loading: boolean
  error: string | null
  showUnreadOnly: boolean

  load: () => Promise<void>
  setShowUnreadOnly: (value: boolean) => Promise<void>
  markRead: (id: number) => Promise<void>
  markAllRead: () => Promise<void>
  remove: (id: number) => Promise<void>
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
  showUnreadOnly: false,

  load: async () => {
    set({ loading: true, error: null })
    try {
      const notifications = await api.notifications.list({ unreadOnly: get().showUnreadOnly })
      const unread = await api.notifications.list({ unreadOnly: true })
      set({ notifications, unreadCount: unread.length, loading: false })
    } catch (error) {
      set({ error: (error as Error).message, loading: false })
    }
  },

  setShowUnreadOnly: async (value) => {
    set({ showUnreadOnly: value })
    await get().load()
  },

  markRead: async (id) => {
    await api.notifications.markRead(id)
    await get().load()
  },

  markAllRead: async () => {
    await api.notifications.markAllRead()
    await get().load()
  },

  remove: async (id) => {
    await api.notifications.remove(id)
    await get().load()
  }
}))
