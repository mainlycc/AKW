'use server'

import { createClient } from '@/lib/supabase/server'

export type StudentSubjectView = {
  subject_id: string
  subject_level_id: string
  subject_name: string | null
  level_name: string | null
  source: 'assignment'
}

/**
 * Subjects for a student.
 * Source of truth: active student_assignments (student_subjects is a synced projection).
 */
export async function listStudentSubjectsFromAssignments(
  studentId: string
): Promise<StudentSubjectView[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('student_assignments')
    .select(
      `
      subject_id,
      subject_level_id,
      subjects ( id, name ),
      subject_levels ( id, level_name )
    `
    )
    .eq('student_id', studentId)
    .eq('status', 'active')

  if (error) {
    throw error
  }

  const rows = data || []
  const seen = new Set<string>()
  const result: StudentSubjectView[] = []

  for (const row of rows) {
    const key = `${row.subject_id}:${row.subject_level_id}`
    if (seen.has(key)) continue
    seen.add(key)

    const subject = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects
    const level = Array.isArray(row.subject_levels)
      ? row.subject_levels[0]
      : row.subject_levels

    result.push({
      subject_id: row.subject_id,
      subject_level_id: row.subject_level_id,
      subject_name: subject?.name ?? null,
      level_name: level?.level_name ?? null,
      source: 'assignment',
    })
  }

  return result
}
