import { getUserProfile } from '@/lib/actions/auth'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TutorScoresView, type TutorAssignmentOption, type TutorScoreRow } from './tutor-scores-view'

export default async function MyScoresPage() {
  const profile = await getUserProfile()

  if (!profile || profile.role !== 'tutor') {
    redirect('/dashboard')
  }

  const supabase = await createClient()

  const { data: assignments } = await supabase
    .from('student_assignments')
    .select(`
      id,
      student_id,
      students (id, first_name, last_name),
      subjects (id, name)
    `)
    .eq('tutor_id', profile.id)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  const assignmentOptions: TutorAssignmentOption[] = (assignments || []).map((row) => {
    const studentRel = row.students as
      | { id: string; first_name: string; last_name: string }
      | { id: string; first_name: string; last_name: string }[]
      | null
    const subjectRel = row.subjects as
      | { id: string; name: string }
      | { id: string; name: string }[]
      | null
    const student = Array.isArray(studentRel) ? studentRel[0] : studentRel
    const subject = Array.isArray(subjectRel) ? subjectRel[0] : subjectRel

    return {
      assignmentId: row.id,
      studentId: row.student_id,
      studentFirstName: student?.first_name ?? '',
      studentLastName: student?.last_name ?? '',
      subjectName: subject?.name ?? null,
    }
  })

  const { data: reports } = await supabase
    .from('student_score_reports')
    .select(`
      id,
      student_id,
      assignment_id,
      score_percent,
      description,
      notes,
      status,
      sent_at,
      created_at,
      students (first_name, last_name),
      student_assignments (
        subjects (name)
      )
    `)
    .eq('tutor_id', profile.id)
    .order('created_at', { ascending: false })

  const rows: TutorScoreRow[] = (reports || []).map((report) => {
    const studentRel = report.students as
      | { first_name: string; last_name: string }
      | { first_name: string; last_name: string }[]
      | null
    const student = Array.isArray(studentRel) ? studentRel[0] : studentRel
    const assignmentRel = report.student_assignments as
      | { subjects: { name: string } | { name: string }[] | null }
      | { subjects: { name: string } | { name: string }[] | null }[]
      | null
    const assignment = Array.isArray(assignmentRel) ? assignmentRel[0] : assignmentRel
    const subjectRel = assignment?.subjects
    const subject = Array.isArray(subjectRel) ? subjectRel[0] : subjectRel

    return {
      id: report.id,
      studentId: report.student_id,
      assignmentId: report.assignment_id,
      scorePercent: report.score_percent,
      description: report.description,
      notes: report.notes ?? null,
      status: report.status as 'pending' | 'sent',
      sentAt: report.sent_at,
      createdAt: report.created_at,
      studentName: student ? `${student.first_name} ${student.last_name}` : 'Nieznany uczeń',
      studentFirstName: student?.first_name || 'Nieznany',
      studentLastName: student?.last_name || 'uczeń',
      subjectName: subject?.name ?? null,
    }
  })

  return <TutorScoresView assignments={assignmentOptions} reports={rows} />
}
