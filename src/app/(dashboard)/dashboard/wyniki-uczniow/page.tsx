import { getUserProfile } from '@/lib/actions/auth'
import { createClient } from '@/lib/supabase/server'
import { resolveParentContact } from '@/lib/score-reports/parent-contact'
import { AdminScoresTable, type AdminScoreRow } from './admin-scores-table'

function unwrapOne<T>(value: unknown): T | null {
  if (!value) return null
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null
  return value as T
}

export default async function AdminScoresPage() {
  const profile = await getUserProfile()

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10">
        <p className="text-sm text-destructive font-medium">
          Brak dostępu. Ta strona jest dostępna tylko dla administratorów.
        </p>
      </div>
    )
  }

  const supabase = await createClient()
  const { data: reports, error } = await supabase
    .from('student_score_reports')
    .select(`
      id,
      student_id,
      tutor_id,
      score_percent,
      description,
      notes,
      status,
      sent_at,
      sent_channel,
      created_at,
      students (
        id,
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
        id,
        full_name
      ),
      student_assignments (
        subjects (name)
      )
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[AdminScoresPage]', error)
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10">
        <p className="text-sm text-destructive font-medium">
          Nie udało się pobrać wyników uczniów.
        </p>
      </div>
    )
  }

  const rows: AdminScoreRow[] = (reports || []).map((raw) => {
    type StudentJoin = {
      id: string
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
    }
    const student = unwrapOne<StudentJoin>(raw.students)
    const tutor = unwrapOne<{ id: string; full_name: string }>(raw.profiles)
    const assignment = unwrapOne<{ subjects: unknown }>(raw.student_assignments)
    const subject = unwrapOne<{ name: string }>(assignment?.subjects)
    const contact = student
      ? resolveParentContact(student)
      : { parentName: 'Rodzic', parentEmail: null, parentPhone: null }

    return {
      id: raw.id,
      createdAt: raw.created_at,
      studentId: student?.id || raw.student_id,
      studentName: student ? `${student.first_name} ${student.last_name}` : 'Nieznany uczeń',
      studentFirstName: student?.first_name || 'Nieznany',
      studentLastName: student?.last_name || 'uczeń',
      tutorId: tutor?.id || raw.tutor_id,
      tutorName: tutor?.full_name || 'Nieznany tutor',
      subjectName: subject?.name ?? null,
      scorePercent: raw.score_percent,
      description: raw.description,
      notes: raw.notes ?? null,
      status: raw.status as 'pending' | 'sent',
      sentAt: raw.sent_at,
      sentChannel: raw.sent_channel,
      parentName: contact.parentName,
      hasEmail: !!contact.parentEmail,
      hasPhone: !!contact.parentPhone,
    }
  })

  return <AdminScoresTable reports={rows} />
}
