/** Categories of auditable actions recorded in the History table. */
export const HISTORY_ACTIONS = [
  'developer.created',
  'developer.updated',
  'developer.deleted',
  'developer.monitoring.enabled',
  'developer.monitoring.disabled',
  'launch.detected',
  'notification.created',
  'settings.updated',
  'system.startup'
] as const
export type HistoryAction = (typeof HISTORY_ACTIONS)[number]

/**
 * An immutable audit-log entry. Every meaningful state change is appended here
 * so the app can render an activity feed and support future analytics.
 */
export interface HistoryEntry {
  id: number
  action: HistoryAction
  /** Entity type the action relates to, e.g. "developer". */
  entityType: string | null
  entityId: number | null
  /** Free-form JSON metadata (already parsed). */
  metadata: Record<string, unknown> | null
  message: string
  createdAt: number
}

export interface CreateHistoryInput {
  action: HistoryAction
  entityType?: string | null
  entityId?: number | null
  metadata?: Record<string, unknown> | null
  message: string
}
