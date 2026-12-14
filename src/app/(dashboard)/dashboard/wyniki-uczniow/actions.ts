'use server'

import { revalidatePath } from 'next/cache'
import { getUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { sendStudentScoreEmail } from '@/lib/email/send'
import { sendStudentScoreSms } from '@/lib/sms/send'
import { sendWithChannel } from '@/lib/notifications/send-with-channel'
import type { NotificationChannel } from '@/lib/types/notifications'
import {
  parentHasChannel,
  resolveParentContact,
} from '@/lib/score-reports/parent-contact'

function headerImageUrl() {
  let appUrl = 'http://localhost:3000'
  if (process.env.NEXT_PUBLIC_APP_URL) {
    appUrl = process.env.NEXT_PUBLIC_APP_URL
  } else if (process.env.VERCEL_URL) {
    appUrl = `https://${process.env.VERCEL_URL}`
  }
  return `${appUrl}/akademia_wiedzy.png`
}

async function requireAdmin() {
  const profile = await getUserProfile()
  if (!profile || profile.role !== 'admin') {
    throw new Error('Brak dostępu')
  }
  return profile
}

type ScoreReportSendRow = {
  id: string
  status: string
  score_percent: number
  description: string
  notes: string | null
  students: {
    first_name: string
    last_name: string
    parent_email: string | null
    parent_phone: string | null
    student_parents: Array<{
      is_primary: boolean
      parents: {
        first_name: string
        last_name: string
        email: string | null
        phone: string | null
      } | null
    }>
  } | null
  profiles: { full_name: string } | null
  student_assignments: { subjects: { name: string } | null } | null
}

function unwrapOne<T>(value: unknown): T | null {
  if (!value) return null
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null
  return value as T
}

export async function sendScoreReportsToParents(input: {
  reportIds: string[]
  message: string
  channel: NotificationChannel
}): Promise<{ success: boolean; error?: string; sentCount?: number; failedCount?: number }> {
  try {
    const adminProfile = await requireAdmin()
    const supabase = await createClient()
    const message = input.message.trim()

    if (!input.reportIds.length) {
      return { success: false, error: 'Nie wybrano wyników' }
    }
    if (!message) {
      return { success: false, error: 'Treść wiadomości nie może być pusta' }
    }

    const uniqueIds = Array.from(new Set(input.reportIds))

    const { data: reports, error } = await supabase
      .from('student_score_reports')
      .select(`
        id,
        status,
        score_percent,
        description,
        notes,
        students (
          first_name,
          last_name,
          parent_email,
          parent_phone,
          student_parents (
            is_primary,
            parents (
              first_name,
              last_name,
              email,
              phone
            )
          )
        ),
        profiles!student_score_reports_tutor_id_fkey (
          full_name
        ),
        student_assignments (
          subjects (name)
        )
      `)
      .in('id', uniqueIds)

    if (error) {
      console.error('sendScoreReportsToParents fetch:', error)
      return { success: false, error: 'Nie udało się pobrać wyników' }
    }

    let sentCount = 0
    let failedCount = 0
    const errors: string[] = []

    for (const raw of reports || []) {
      const report: ScoreReportSendRow = {
        id: raw.id,
        status: raw.status,
        score_percent: raw.score_percent,
        description: raw.description,
        notes: raw.notes ?? null,
        students: unwrapOne<ScoreReportSendRow['students']>(raw.students),
        profiles: unwrapOne<ScoreReportSendRow['profiles']>(raw.profiles),
        student_assignments: unwrapOne<ScoreReportSendRow['student_assignments']>(
          raw.student_assignments
        ),
      }

      if (report.status !== 'pending') {
        continue
      }

      const student = report.students
      if (!student) {
        failedCount++
        errors.push('Brak danych ucznia')
        continue
      }

      const studentName = `${student.first_name} ${student.last_name}`
      const tutorName = report.profiles?.full_name || 'tutor'
      const subjectRel = unwrapOne<{ name: string }>(report.student_assignments?.subjects ?? null)
      const subjectName = subjectRel?.name ?? null
      const contact = resolveParentContact(student)
      const channelCheck = parentHasChannel(contact, input.channel)

      if (!channelCheck.ok) {
        failedCount++
        errors.push(`${studentName}: ${channelCheck.error}`)
        continue
      }

      const hasEmail = !!contact.parentEmail
      const hasPhone = !!contact.parentPhone

      const result = await sendWithChannel(input.channel, {
        sendEmail:
          hasEmail && (input.channel === 'email' || input.channel === 'both')
            ? () =>
                sendStudentScoreEmail({
                  to: contact.parentEmail as string,
                  parentName: contact.parentName,
                  studentName,
                  scorePercent: report.score_percent,
                  description: report.description,
                  notes: report.notes,
                  tutorName,
                  subjectName,
                  message,
                  headerImageUrl: headerImageUrl(),
                })
            : undefined,
        sendSms:
          hasPhone && (input.channel === 'sms' || input.channel === 'both')
            ? () =>
                sendStudentScoreSms({
                  toPhone: contact.parentPhone as string,
                  studentName,
                  scorePercent: report.score_percent,
                  description: report.description,
                  notes: report.notes,
                  message,
                })
            : undefined,
      })

      if (!result.success) {
        failedCount++
        errors.push(`${studentName}: ${result.error || 'wysyłka nie powiodła się'}`)
        continue
      }

      const { data: updated, error: updateError } = await supabase
        .from('student_score_reports')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          sent_by: adminProfile.id,
          sent_channel: input.channel,
        })
        .eq('id', report.id)
        .eq('status', 'pending')
        .select('id')

      if (updateError || !updated?.length) {
        failedCount++
        errors.push(`${studentName}: wynik został wysłany, ale nie oznaczono statusu`)
        continue
      }

      sentCount++
    }

    revalidatePath('/dashboard/wyniki-uczniow')
    revalidatePath('/dashboard/moje-wyniki')

    if (sentCount === 0) {
      return {
        success: false,
        error: errors[0] || 'Nie wysłano żadnego wyniku',
        sentCount,
        failedCount,
      }
    }

    return {
      success: true,
      error: failedCount > 0 ? errors.slice(0, 3).join('; ') : undefined,
      sentCount,
      failedCount,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieoczekiwany błąd',
    }
  }
}
