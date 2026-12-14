import { createClient } from "@/lib/supabase/server"
import { getUserProfile } from "@/lib/actions/auth"
import { getDefaultTutorRate } from "../stawki/actions"
import { TutorsTable } from "./tutors-table"

interface TutorSubjectLevel {
  id: string
  tutor_id: string
  subject_id: string
  subject_level_id: string
  subjects: { id: string; name: string; color?: string | null } | null
  subject_levels: { id: string; level_name: string; price_per_hour: number } | null
}

export default async function TutorsPage() {
  const profile = await getUserProfile()
  const supabase = await createClient()

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10">
        <p className="text-sm text-destructive font-medium">
          Brak dostępu. Ta strona jest dostępna tylko dla administratorów.
        </p>
      </div>
    )
  }

  const { data: tutors } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, role, hourly_rate, bio, messenger_url, public_booking_enabled, created_at, updated_at')
    .eq('role', 'tutor')
    .order('created_at', { ascending: false })

  const tutorIds = (tutors || []).map((t) => t.id)

  const emptyStats = {
    activeAssignments: 0,
    totalHours: 0,
    weeklyLessons: 0,
    totalSessions: 0,
  }

  const assignmentCountByTutor = new Map<string, number>()
  const sessionStatsByTutor = new Map<string, { totalMinutes: number; count: number }>()
  const weeklySlotsByTutor = new Map<string, number>()

  if (tutorIds.length > 0) {
    const [assignmentsRes, sessionsRes, weeklySlotsRes, allTutorSubjectsRes, defaultTutorRate] =
      await Promise.all([
        supabase
          .from('student_assignments')
          .select('tutor_id')
          .in('tutor_id', tutorIds)
          .eq('status', 'active'),
        supabase
          .from('tutoring_sessions')
          .select('tutor_id, duration_minutes')
          .in('tutor_id', tutorIds),
        supabase
          .from('booked_slots')
          .select('tutor_id')
          .in('tutor_id', tutorIds)
          .eq('status', 'booked'),
        supabase
          .from('tutor_subject_levels')
          .select(`
            id,
            tutor_id,
            subject_id,
            subject_level_id,
            subjects (
              id,
              name,
              color
            ),
            subject_levels (
              id,
              level_name,
              price_per_hour
            )
          `),
        getDefaultTutorRate(),
      ])

    for (const row of assignmentsRes.data || []) {
      assignmentCountByTutor.set(
        row.tutor_id,
        (assignmentCountByTutor.get(row.tutor_id) || 0) + 1
      )
    }

    for (const row of sessionsRes.data || []) {
      const prev = sessionStatsByTutor.get(row.tutor_id) || { totalMinutes: 0, count: 0 }
      prev.totalMinutes += row.duration_minutes || 0
      prev.count += 1
      sessionStatsByTutor.set(row.tutor_id, prev)
    }

    for (const row of weeklySlotsRes.data || []) {
      weeklySlotsByTutor.set(
        row.tutor_id,
        (weeklySlotsByTutor.get(row.tutor_id) || 0) + 1
      )
    }

    const tutorSubjects: Record<string, TutorSubjectLevel[]> = {}
    allTutorSubjectsRes.data?.forEach((ts) => {
      if (!tutorSubjects[ts.tutor_id]) {
        tutorSubjects[ts.tutor_id] = []
      }
      tutorSubjects[ts.tutor_id]!.push(ts as unknown as TutorSubjectLevel)
    })

    const tutorsWithStats = (tutors || []).map((tutor) => {
      const sessionStats = sessionStatsByTutor.get(tutor.id)
      return {
        ...tutor,
        activeAssignments: assignmentCountByTutor.get(tutor.id) || 0,
        totalHours: (sessionStats?.totalMinutes || 0) / 60,
        weeklyLessons: weeklySlotsByTutor.get(tutor.id) || 0,
        totalSessions: sessionStats?.count || 0,
      }
    })

    return (
      <div className="space-y-4">
        <TutorsTable
          tutors={tutorsWithStats}
          tutorSubjects={tutorSubjects}
          defaultTutorRate={defaultTutorRate}
        />
      </div>
    )
  }

  const defaultTutorRate = await getDefaultTutorRate()

  return (
    <div className="space-y-4">
      <TutorsTable
        tutors={(tutors || []).map((tutor) => ({ ...tutor, ...emptyStats }))}
        tutorSubjects={{}}
        defaultTutorRate={defaultTutorRate}
      />
    </div>
  )
}
