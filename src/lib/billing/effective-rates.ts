'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

/**
 * Effective student hourly rate (PLN/h).
 * Hierarchy is owned by Postgres: get_effective_student_rate().
 */
export async function getEffectiveStudentRate(studentId: string): Promise<number> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_effective_student_rate', {
      p_student_id: studentId,
    })
    if (!error && data != null && !Number.isNaN(Number(data))) {
      return Number(data)
    }
  } catch {
    // fall through to admin
  }

  const admin = createAdminClient()
  const { data, error } = await admin.rpc('get_effective_student_rate', {
    p_student_id: studentId,
  })

  if (error || data == null || Number.isNaN(Number(data))) {
    console.error('[getEffectiveStudentRate]', error)
    return 100
  }
  return Number(data)
}

/**
 * Effective tutor hourly rate (PLN/h).
 */
export async function getEffectiveTutorRate(tutorId: string): Promise<number | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_effective_tutor_rate', {
      p_tutor_id: tutorId,
    })
    if (!error) {
      return data == null ? null : Number(data)
    }
  } catch {
    // fall through to admin
  }

  const admin = createAdminClient()
  const { data, error } = await admin.rpc('get_effective_tutor_rate', {
    p_tutor_id: tutorId,
  })

  if (error) {
    console.error('[getEffectiveTutorRate]', error)
    return null
  }
  return data == null ? null : Number(data)
}
