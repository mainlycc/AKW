import { createAdminClient } from '@/lib/supabase/admin'
import type { NotificationType } from '@/lib/notifications/types'

export interface InsertNotificationParams {
  userId: string
  type: NotificationType
  title: string
  message: string
  metadata?: Record<string, unknown>
}

/**
 * Inserts a notification via service role (no cookies / no session).
 * Safe to call from cron route handlers and server actions.
 */
export async function insertNotification(
  params: InsertNotificationParams
): Promise<string> {
  const admin = createAdminClient()

  const { data, error } = await admin
    .from('notifications')
    .insert({
      user_id: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      metadata: params.metadata || {},
    })
    .select('id')
    .single()

  if (error) {
    console.error('Error creating notification:', error)
    throw error
  }

  return data.id
}
