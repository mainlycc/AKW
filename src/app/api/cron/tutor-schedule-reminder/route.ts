import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createNotification } from '@/lib/actions/notifications'
import { sendTutorBiweeklyReminderEmail } from '@/lib/email/send'
import {
  AVAILABILITY_LABELS,
  biweeklyTutorReminderMessage,
} from '@/lib/labels/availability'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const JOB_KEY = 'tutor-schedule-reminder'
const MIN_INTERVAL_MS = 14 * 24 * 60 * 60 * 1000

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[tutor-schedule-reminder] CRON_SECRET is not set')
    return false
  }

  const authHeader = request.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return false
  }

  return authHeader.slice('Bearer '.length) === secret
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()
  const now = new Date()

  const { data: lastRun, error: lastRunError } = await admin
    .from('cron_job_runs')
    .select('last_success_at')
    .eq('job_key', JOB_KEY)
    .maybeSingle()

  if (lastRunError) {
    console.error('[tutor-schedule-reminder] Failed to read cron_job_runs:', lastRunError)
    return NextResponse.json(
      { error: 'Failed to read last run timestamp', details: lastRunError.message },
      { status: 500 }
    )
  }

  if (lastRun?.last_success_at) {
    const lastSuccessAt = new Date(lastRun.last_success_at).getTime()
    const elapsed = now.getTime() - lastSuccessAt
    if (elapsed < MIN_INTERVAL_MS) {
      const nextEligibleAt = new Date(lastSuccessAt + MIN_INTERVAL_MS).toISOString()
      return NextResponse.json({
        skipped: true,
        reason: 'Interval of 14 days not yet elapsed',
        lastSuccessAt: lastRun.last_success_at,
        nextEligibleAt,
      })
    }
  }

  const { data: tutors, error: tutorsError } = await admin
    .from('profiles')
    .select('id, full_name, email')
    .eq('role', 'tutor')

  if (tutorsError) {
    console.error('[tutor-schedule-reminder] Failed to load tutors:', tutorsError)
    return NextResponse.json(
      { error: 'Failed to load tutors', details: tutorsError.message },
      { status: 500 }
    )
  }

  const message = biweeklyTutorReminderMessage()
  let sent = 0
  let failed = 0
  let skippedNoEmail = 0
  const errors: Array<{ tutorId: string; error: string }> = []

  for (const tutor of tutors || []) {
    const email = tutor.email?.trim() || null
    if (!email) {
      skippedNoEmail += 1
      continue
    }

    try {
      await createNotification({
        userId: tutor.id,
        type: 'availability_reminder',
        title: AVAILABILITY_LABELS.biweeklyReminderTitle,
        message,
        metadata: { source: 'cron', jobKey: JOB_KEY },
        skipRevalidate: true,
      })

      const emailResult = await sendTutorBiweeklyReminderEmail({
        to: email,
        tutorName: tutor.full_name || 'Tutorze',
      })

      if (!emailResult.success) {
        failed += 1
        errors.push({
          tutorId: tutor.id,
          error: emailResult.error || 'Email send failed',
        })
        continue
      }

      sent += 1
    } catch (error) {
      failed += 1
      errors.push({
        tutorId: tutor.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  // Mark success only when at least one reminder went out, or there were simply no eligible tutors.
  const shouldRecordSuccess = failed === 0 || sent > 0
  if (shouldRecordSuccess) {
    const { error: upsertError } = await admin.from('cron_job_runs').upsert(
      {
        job_key: JOB_KEY,
        last_success_at: now.toISOString(),
        updated_at: now.toISOString(),
      },
      { onConflict: 'job_key' }
    )

    if (upsertError) {
      console.error('[tutor-schedule-reminder] Failed to update cron_job_runs:', upsertError)
      return NextResponse.json(
        {
          error: 'Reminders processed but failed to record run timestamp',
          details: upsertError.message,
          sent,
          failed,
          skippedNoEmail,
          errors,
        },
        { status: 500 }
      )
    }
  }

  return NextResponse.json({
    skipped: false,
    sent,
    failed,
    skippedNoEmail,
    totalTutors: tutors?.length ?? 0,
    errors: errors.length > 0 ? errors : undefined,
  })
}
