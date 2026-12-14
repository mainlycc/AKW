'use server'

import { revalidatePath } from 'next/cache'
import { getUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createNotification } from '@/lib/actions/notifications'

async function requireTutor() {
  const profile = await getUserProfile()
  if (!profile || profile.role !== 'tutor') {
    throw new Error('Brak dostępu')
  }
  return profile
}

async function notifyAdminsOfScore(params: {
  tutorName: string
  studentName: string
  scorePercent: number
  reportId: string
}) {
  const admin = createAdminClient()
  const { data: admins, error } = await admin
    .from('profiles')
    .select('id')
    .eq('role', 'admin')

  if (error || !admins?.length) {
    console.error('[notifyAdminsOfScore] Failed to fetch admins:', error)
    return
  }

  await Promise.all(
    admins.map((adminProfile) =>
      createNotification({
        userId: adminProfile.id,
        type: 'student_score_submitted',
        title: 'Nowa ocena ucznia',
        message: `${params.tutorName} dodał ocenę ${params.scorePercent}% dla ucznia ${params.studentName}.`,
        metadata: { reportId: params.reportId },
        skipRevalidate: true,
      })
    )
  )

  revalidatePath('/dashboard/powiadomienia')
  revalidatePath('/dashboard', 'layout')
}

export async function createScoreReport(input: {
  studentId: string
  assignmentId?: string | null
  scorePercent: number
  description: string
  notes?: string | null
}): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await requireTutor()
    const supabase = await createClient()

    const scorePercent = Number(input.scorePercent)
    const description = input.description.trim()
    const notes = input.notes?.trim() || null

    if (!Number.isInteger(scorePercent) || scorePercent < 0 || scorePercent > 100) {
      return { success: false, error: 'Wynik musi być liczbą całkowitą od 0 do 100' }
    }
    if (!description) {
      return { success: false, error: 'Wybierz lub wpisz zakres oceny' }
    }

    const assignmentQuery = supabase
      .from('student_assignments')
      .select(`
        id,
        student_id,
        students (first_name, last_name)
      `)
      .eq('tutor_id', profile.id)
      .eq('student_id', input.studentId)
      .eq('status', 'active')

    const { data: assignments, error: assignmentError } = input.assignmentId
      ? await assignmentQuery.eq('id', input.assignmentId)
      : await assignmentQuery

    if (assignmentError || !assignments?.length) {
      return { success: false, error: 'Uczeń nie jest przypisany do Ciebie' }
    }

    const assignmentId = input.assignmentId || null

    const { data: inserted, error } = await supabase
      .from('student_score_reports')
      .insert({
        student_id: input.studentId,
        tutor_id: profile.id,
        assignment_id: assignmentId,
        score_percent: scorePercent,
        description,
        notes,
        status: 'pending',
      })
      .select('id')
      .single()

    if (error || !inserted) {
      console.error('Error creating score report:', error)
      return { success: false, error: 'Nie udało się zapisać oceny' }
    }

    const studentRel = assignments[0].students as
      | { first_name: string; last_name: string }
      | { first_name: string; last_name: string }[]
      | null
    const student = Array.isArray(studentRel) ? studentRel[0] : studentRel
    const studentName = student
      ? `${student.first_name} ${student.last_name}`
      : 'uczeń'

    await notifyAdminsOfScore({
      tutorName: profile.full_name,
      studentName,
      scorePercent,
      reportId: inserted.id,
    })

    revalidatePath('/dashboard/moje-wyniki')
    revalidatePath('/dashboard/wyniki-uczniow')
    return { success: true }
  } catch (error) {
    console.error('createScoreReport:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieoczekiwany błąd',
    }
  }
}

export async function updatePendingScoreReport(input: {
  id: string
  studentId: string
  assignmentId?: string | null
  scorePercent: number
  description: string
  notes?: string | null
}): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await requireTutor()
    const supabase = await createClient()

    const scorePercent = Number(input.scorePercent)
    const description = input.description.trim()
    const notes = input.notes?.trim() || null

    if (!Number.isInteger(scorePercent) || scorePercent < 0 || scorePercent > 100) {
      return { success: false, error: 'Wynik musi być liczbą całkowitą od 0 do 100' }
    }
    if (!description) {
      return { success: false, error: 'Wybierz lub wpisz zakres oceny' }
    }

    const { data: existing } = await supabase
      .from('student_score_reports')
      .select('id, status')
      .eq('id', input.id)
      .eq('tutor_id', profile.id)
      .single()

    if (!existing) {
      return { success: false, error: 'Nie znaleziono wyniku' }
    }
    if (existing.status !== 'pending') {
      return { success: false, error: 'Wysłanego wyniku nie można edytować' }
    }

    const { data: assignment } = await supabase
      .from('student_assignments')
      .select('id')
      .eq('tutor_id', profile.id)
      .eq('student_id', input.studentId)
      .eq('status', 'active')
      .maybeSingle()

    if (!assignment) {
      return { success: false, error: 'Uczeń nie jest przypisany do Ciebie' }
    }

    const { error } = await supabase
      .from('student_score_reports')
      .update({
        student_id: input.studentId,
        assignment_id: input.assignmentId || null,
        score_percent: scorePercent,
        description,
        notes,
      })
      .eq('id', input.id)
      .eq('tutor_id', profile.id)
      .eq('status', 'pending')

    if (error) {
      console.error('Error updating score report:', error)
      return { success: false, error: 'Nie udało się zapisać zmian' }
    }

    revalidatePath('/dashboard/moje-wyniki')
    revalidatePath('/dashboard/wyniki-uczniow')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieoczekiwany błąd',
    }
  }
}

export async function deletePendingScoreReport(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await requireTutor()
    const supabase = await createClient()

    const { data: existing } = await supabase
      .from('student_score_reports')
      .select('id, status')
      .eq('id', id)
      .eq('tutor_id', profile.id)
      .single()

    if (!existing) {
      return { success: false, error: 'Nie znaleziono wyniku' }
    }
    if (existing.status !== 'pending') {
      return { success: false, error: 'Wysłanego wyniku nie można usunąć' }
    }

    const { error } = await supabase
      .from('student_score_reports')
      .delete()
      .eq('id', id)
      .eq('tutor_id', profile.id)
      .eq('status', 'pending')

    if (error) {
      return { success: false, error: 'Nie udało się usunąć wyniku' }
    }

    revalidatePath('/dashboard/moje-wyniki')
    revalidatePath('/dashboard/wyniki-uczniow')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieoczekiwany błąd',
    }
  }
}
