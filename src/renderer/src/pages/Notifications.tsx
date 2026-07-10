import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, CheckCheck, Info, Trash2, TriangleAlert, X } from 'lucide-react'
import type { AppNotification } from '@shared/types'
import type { NotificationLevel } from '@shared/constants'
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, LoadingState, Toggle } from '@renderer/components/ui'
import type { BadgeProps } from '@renderer/components/ui'
import { cn } from '@renderer/lib/cn'
import { timeAgo } from '@renderer/lib/format'
import { useNotificationStore } from '@renderer/store/useNotificationStore'

const LEVEL_META: Record<
  NotificationLevel,
  { tone: BadgeProps['tone']; icon: React.ReactNode; colorClass: string }
> = {
  info: { tone: 'info', icon: <Info size={16} />, colorClass: 'text-info' },
  success: { tone: 'positive', icon: <CheckCheck size={16} />, colorClass: 'text-positive' },
  warning: { tone: 'warning', icon: <TriangleAlert size={16} />, colorClass: 'text-warning' },
  critical: { tone: 'negative', icon: <AlertOctagon size={16} />, colorClass: 'text-negative' }
}

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    loading,
    showUnreadOnly,
    load,
    setShowUnreadOnly,
    markRead,
    markAllRead,
    remove
  } = useNotificationStore()

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Notifications"
          subtitle={`${unreadCount} unread`}
          actions={
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-content-secondary">
                Unread only
                <Toggle checked={showUnreadOnly} onChange={setShowUnreadOnly} />
              </label>
              <Button variant="outline" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>
                <CheckCheck size={14} /> Mark all read
              </Button>
            </div>
          }
        />
        <CardBody className="p-0">
          {loading && notifications.length === 0 ? (
            <LoadingState label="Loading notifications…" />
          ) : notifications.length === 0 ? (
            <EmptyState
              title="You're all caught up"
              description="New alerts about tracked developers will appear here."
            />
          ) : (
            <ul className="divide-y divide-terminal-border">
              {notifications.map((n) => (
                <NotificationRow key={n.id} notification={n} onRead={markRead} onRemove={remove} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

function NotificationRow({
  notification,
  onRead,
  onRemove
}: {
  notification: AppNotification
  onRead: (id: number) => void
  onRemove: (id: number) => void
}) {
  const meta = LEVEL_META[notification.level]
  return (
    <li
      className={cn(
        'flex items-start gap-3 px-4 py-3 transition-colors',
        !notification.read && 'bg-brand/[0.04]'
      )}
    >
      <span className={cn('mt-0.5 shrink-0', meta.colorClass)}>{meta.icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-content-primary">{notification.title}</p>
          <Badge tone={meta.tone}>{notification.level}</Badge>
          {!notification.read && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
        </div>
        {notification.body && (
          <p className="mt-0.5 text-xs text-content-secondary">{notification.body}</p>
        )}
        <div className="mt-1 flex items-center gap-3 text-2xs text-content-muted">
          <span>{timeAgo(notification.createdAt)}</span>
          {notification.link && (
            <Link to={notification.link} className="text-brand hover:underline no-drag">
              View
            </Link>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {!notification.read && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mark read"
            onClick={() => onRead(notification.id)}
          >
            <X size={14} />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete notification"
          className="hover:text-negative"
          onClick={() => onRemove(notification.id)}
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </li>
  )
}
