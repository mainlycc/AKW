'use client'

import { useMemo, useState, useEffect, useCallback } from "react"
import dynamic from "next/dynamic"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TimeSlotGrid } from "../../kalendarz/time-slot-grid"
import type { TutorAvailabilityData, DayOfWeek } from "@/lib/types/availability.types"
import type { BookedSlot } from "@/lib/types/booked-slots.types"
import { SLOT_DURATION_MINUTES, DAY_NAMES } from "@/lib/types/availability.types"
import { slotMatchesWeekdayTime } from "@/lib/utils/availability-helpers"
import { Button } from "@/components/ui/button"
import {
  IconArrowLeft,
  IconBook,
  IconCalculator,
  IconCalendarPlus,
  IconCopy,
  IconDotsVertical,
  IconExternalLink,
  IconInfoCircle,
  IconLanguage,
  IconMail,
  IconPencil,
  IconPhoneOff,
  IconFlask,
} from "@tabler/icons-react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { StudentNameLink } from "@/components/student-name-link"
import type { ReservationNotificationContext } from "./notification-actions"
import { cancelTutorBookedSlot } from "./actions"
import { ConfirmDialog } from "@/components/confirm-dialog"

const TutorDetailDialog = dynamic(
  () => import("../tutor-detail-dialog").then((m) => m.TutorDetailDialog),
  { ssr: false }
)
const SlotReservationDialog = dynamic(
  () => import("./slot-reservation-dialog").then((m) => m.SlotReservationDialog),
  { ssr: false }
)
const ReservationNotificationsDialog = dynamic(
  () =>
    import("./reservation-notifications-dialog").then(
      (m) => m.ReservationNotificationsDialog
    ),
  { ssr: false }
)
const ComposeSendDialog = dynamic(
  () =>
    import("@/components/messaging/compose-send-dialog").then(
      (m) => m.ComposeSendDialog
    ),
  { ssr: false }
)
import { AVAILABILITY_LABELS, availabilityReminderMessage } from "@/lib/labels/availability"
import { sendAvailabilityReminderToTutor } from "./availability-reminder-actions"
import { toast } from "sonner"

interface Tutor {
  id: string
  full_name: string
  email: string
  phone: string | null
  messenger_url?: string | null
  bio: string | null
  hourly_rate: number | null
  public_booking_enabled?: boolean | null
  activeAssignments?: number
  totalHours?: number
  totalSessions?: number
}

interface StudentWithRelations {
  id: string
  first_name: string
  last_name: string
  parent_email: string
  parent_phone: string | null
  hourly_rate?: number | null
  student_parents?: Array<{
    id: string
    is_primary: boolean
    parents: {
      id: string
      first_name: string
      last_name: string
      email: string
      phone: string | null
    } | null
  }>
  student_assignments?: Array<{
    id: string
    status: string
    subjects: {
      id: string
      name: string
      color?: string | null
    } | null
    subject_levels: {
      id: string
      level_name: string
    } | null
  }>
}

interface TutorSubjectLevel {
  id: string
  subject_id: string
  subject_level_id: string
  subjects: { id: string; name: string; color?: string | null } | null
  subject_levels: { id: string; level_name: string; price_per_hour: number } | null
}

interface TutorDetailsViewProps {
  tutor: Tutor
  defaultTutorRate: number | null
  availability: TutorAvailabilityData | null
  bookedSlots: BookedSlot[]
  students: StudentWithRelations[]
  tutorSubjects: TutorSubjectLevel[]
}

const formatDate = (dateString: string): string => {
  const date = new Date(dateString)
  return date.toLocaleDateString('pl-PL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}

function subjectIcon(name: string) {
  const n = name.toLowerCase()
  if (n.includes("fizyk") || n.includes("chemic") || n.includes("biol")) return IconFlask
  if (n.includes("mat")) return IconCalculator
  if (n.includes("angiel") || n.includes("niemiec") || n.includes("język") || n.includes("jezyk")) {
    return IconLanguage
  }
  return IconBook
}

export function TutorDetailsView({
  tutor,
  defaultTutorRate,
  availability,
  bookedSlots: initialBookedSlots,
  students,
  tutorSubjects,
}: TutorDetailsViewProps) {
  const router = useRouter()
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>(initialBookedSlots)
  const [reservationOpen, setReservationOpen] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<{
    day: DayOfWeek
    start: string
    end: string
  } | null>(null)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [slotToCancel, setSlotToCancel] = useState<BookedSlot | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [notificationContext, setNotificationContext] = useState<ReservationNotificationContext | null>(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [availabilityReminderOpen, setAvailabilityReminderOpen] = useState(false)

  useEffect(() => {
    setBookedSlots((prev) => {
      const serverIds = new Set(initialBookedSlots.map((s) => s.id))
      const pendingLocal = prev.filter((s) => !serverIds.has(s.id))
      return [...initialBookedSlots, ...pendingLocal]
    })
  }, [initialBookedSlots])

  // Pobierz podstawowe informacje o rodzicach (pierwszy główny rodzic)
  const getPrimaryParentInfo = (student: StudentWithRelations) => {
    const parents = student.student_parents || []
    const primaryParent = parents.find(p => p.is_primary) || parents[0]
    if (primaryParent?.parents) {
      return {
        email: primaryParent.parents.email,
        phone: primaryParent.parents.phone,
      }
    }
    return {
      email: student.parent_email,
      phone: student.parent_phone,
    }
  }

  // Formatuj przedmioty tutora do wyświetlenia
  const tutorSubjectsGrouped = useMemo(() => {
    const map = new Map<
      string,
      { subject: { id?: string; name: string; color?: string | null }; levels: string[] }
    >()

    for (const ts of tutorSubjects || []) {
      const subject = Array.isArray(ts.subjects) ? ts.subjects[0] : ts.subjects
      const level = Array.isArray(ts.subject_levels) ? ts.subject_levels[0] : ts.subject_levels
      if (!subject || !level) continue

      const existing = map.get(subject.id)
      if (!existing) {
        map.set(subject.id, {
          subject,
          levels: [level.level_name],
        })
      } else if (!existing.levels.includes(level.level_name)) {
        existing.levels.push(level.level_name)
      }
    }

    return Array.from(map.values()).map((entry) => ({
      subject: entry.subject,
      levels: entry.levels.sort((a, b) => a.localeCompare(b, 'pl')),
    }))
  }, [tutorSubjects])

  const buildSubjectGroupsFromAssignments = (
    assignments: StudentWithRelations['student_assignments']
  ): { subject: { id: string; name: string }; levels: { id: string; level_name: string }[] }[] => {
    const map = new Map<
      string,
      { subject: { id: string; name: string }; levels: { id: string; level_name: string }[] }
    >()

    for (const a of assignments ?? []) {
      if (a.status !== 'active') continue
      const subject = a.subjects
      const level = a.subject_levels
      if (!subject?.id || !level?.id) continue

      const existing = map.get(subject.id)
      if (!existing) {
        map.set(subject.id, {
          subject: { id: subject.id, name: subject.name },
          levels: [{ id: level.id, level_name: level.level_name }],
        })
      } else if (!existing.levels.some((l) => l.id === level.id)) {
        existing.levels.push({ id: level.id, level_name: level.level_name })
      }
    }

    return Array.from(map.values()).map((entry) => ({
      ...entry,
      levels: entry.levels.sort((a, b) => a.level_name.localeCompare(b.level_name, 'pl')),
    }))
  }

  const assignedStudents = useMemo(
    () =>
      students.map((s) => ({
        id: s.id,
        first_name: s.first_name,
        last_name: s.last_name,
        hourly_rate:
          s.hourly_rate != null && !Number.isNaN(Number(s.hourly_rate))
            ? Number(s.hourly_rate)
            : null,
        subjects: buildSubjectGroupsFromAssignments(s.student_assignments),
      })),
    [students]
  )

  const tutorSubjectsForDialog = useMemo(() => {
    const map = new Map<
      string,
      { subject: { id: string; name: string }; levels: { id: string; level_name: string }[] }
    >()

    for (const ts of tutorSubjects) {
      const subject = Array.isArray(ts.subjects) ? ts.subjects[0] : ts.subjects
      const level = Array.isArray(ts.subject_levels) ? ts.subject_levels[0] : ts.subject_levels
      if (!subject?.id || !level?.id) continue

      const existing = map.get(subject.id)
      if (!existing) {
        map.set(subject.id, {
          subject: { id: subject.id, name: subject.name },
          levels: [{ id: level.id, level_name: level.level_name }],
        })
      } else if (!existing.levels.some((l) => l.id === level.id)) {
        existing.levels.push({ id: level.id, level_name: level.level_name })
      }
    }

    return Array.from(map.values()).map((entry) => ({
      ...entry,
      levels: entry.levels.sort((a, b) => a.level_name.localeCompare(b.level_name, 'pl')),
    }))
  }, [tutorSubjects])

  const getBookedSlotStudentName = (slot: BookedSlot): string => {
    type BookedSlotWithAssignment = BookedSlot & {
      student_assignments?: {
        students?: { first_name: string; last_name: string } | null
      } | null
    }
    const stud = (slot as BookedSlotWithAssignment).student_assignments?.students
    if (stud?.first_name || stud?.last_name) {
      return `${stud.first_name ?? ''} ${stud.last_name ?? ''}`.trim()
    }
    return 'uczeń'
  }

  const handleConfirmCancel = async () => {
    if (!slotToCancel || isCancelling) return

    const cancelled = slotToCancel
    setCancelDialogOpen(false)
    setSlotToCancel(null)
    setBookedSlots((prev) => prev.filter((s) => s.id !== cancelled.id))

    setIsCancelling(true)
    try {
      await cancelTutorBookedSlot(cancelled.id, tutor.id)
      toast.success('Rezerwacja anulowana')
    } catch {
      setBookedSlots((prev) => [...prev, cancelled])
      toast.error('Nie udało się anulować rezerwacji')
    } finally {
      setIsCancelling(false)
    }
  }

  const handleSlotClick = useCallback((day: DayOfWeek, startTime: string, endTime: string) => {
    const normalizeTime = (t: string) => t.substring(0, 5)
    const isBooked = bookedSlots.some((b) => slotMatchesWeekdayTime(b, day, startTime))

    if (isBooked) {
      const slot = bookedSlots.find((b) => slotMatchesWeekdayTime(b, day, startTime))
      if (slot) {
        setSlotToCancel(slot)
        setCancelDialogOpen(true)
      }
      return
    }

    const isAvailable = availability?.slots.some(
      (s) =>
        s.day_of_week === day &&
        normalizeTime(s.start_time) === startTime &&
        normalizeTime(s.end_time) === endTime &&
        s.is_available
    )

    if (!isAvailable) return

    if (tutorSubjectsForDialog.length === 0) {
      toast.error('Tutor nie ma przypisanych przedmiotów — dodaj je w edycji profilu tutora.')
      return
    }

    setSelectedSlot({ day, start: startTime, end: endTime })
    setReservationOpen(true)
  }, [bookedSlots, availability?.slots, tutorSubjectsForDialog.length])

  const handleReserved = (bookedSlot: BookedSlot) => {
    setBookedSlots((prev) => {
      if (prev.some((s) => s.id === bookedSlot.id)) return prev
      return [...prev, bookedSlot]
    })
    router.refresh()
  }

  const availableSlotsCount = availability?.slots.filter(s => s.is_available).length || 0
  const weeklyHours = (availableSlotsCount * SLOT_DURATION_MINUTES) / 60

  const bookedHours = useMemo(() => {
    const toMinutes = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number)
      if (Number.isNaN(hours) || Number.isNaN(minutes)) return 0
      return hours * 60 + minutes
    }

    const totalMinutes = bookedSlots.reduce((acc, slot) => {
      const start = toMinutes(slot.start_time)
      const end = toMinutes(slot.end_time)
      if (end <= start) return acc
      return acc + (end - start)
    }, 0)

    return totalMinutes / 60
  }, [bookedSlots])

  const activeAssignments = useMemo(
    () =>
      students.reduce(
        (acc, student) => acc + (student.student_assignments?.length || 0),
        0
      ),
    [students]
  )

  const tutorWithStats = useMemo(
    () => ({
      ...tutor,
      activeAssignments,
      totalSessions: bookedSlots.length,
      totalHours: bookedHours,
    }),
    [activeAssignments, bookedHours, bookedSlots, tutor]
  )

  const effectiveHourlyRate = tutor.hourly_rate ?? defaultTutorRate
  const hourlyRateText =
    effectiveHourlyRate === null || effectiveHourlyRate === undefined
      ? "-"
      : `${effectiveHourlyRate.toFixed(0)} zł/h`

  const isAvailableForSubmissions = tutor.public_booking_enabled !== false
  const heroSubtitle =
    tutor.bio?.trim() ||
    (tutorSubjectsGrouped.length > 0
      ? tutorSubjectsGrouped
          .map(({ subject, levels }) =>
            levels.length > 0 ? `${subject.name} (${levels.join(", ")})` : subject.name
          )
          .join(" · ")
      : "Brak opisu profilu")

  const copyToClipboard = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`Skopiowano: ${label}`)
    } catch {
      toast.error("Nie udało się skopiować do schowka")
    }
  }

  const scrollToReservation = () => {
    document.getElementById("rezerwacja")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const renderStudentRowData = (student: StudentWithRelations) => {
    const parentInfo = getPrimaryParentInfo(student)

    const dialogStudentParents = (student.student_parents || [])
      .filter((sp) => !!sp.parents)
      .map((sp) => ({
        id: sp.id,
        is_primary: sp.is_primary,
        parents: {
          id: sp.parents!.id,
          first_name: sp.parents!.first_name,
          last_name: sp.parents!.last_name,
          email: sp.parents!.email,
          phone: sp.parents!.phone,
          parent_type: "parent",
        },
      }))

    const assignmentLevels = (student.student_assignments || []).filter(
      (a) => a.subjects && a.subject_levels
    )

    const dialogStudentSubjects = Array.from(
      new Set(
        assignmentLevels
          .map((a) => a.subject_levels!.id)
          .filter((id): id is string => !!id)
      )
    )

    const subjectsMap = new Map<
      string,
      {
        id: string
        name: string
        color?: string | null
        subject_levels: {
          id: string
          level_name: string
          level_order: number
          price_per_hour: number
        }[]
      }
    >()

    assignmentLevels.forEach((a) => {
      const subject = a.subjects
      const level = a.subject_levels
      if (!subject || !level) return

      const existing = subjectsMap.get(subject.id)
      if (!existing) {
        subjectsMap.set(subject.id, {
          id: subject.id,
          name: subject.name,
          color: (subject as { color?: string | null }).color ?? null,
          subject_levels: [
            {
              id: level.id,
              level_name: level.level_name,
              level_order: 0,
              price_per_hour: 0,
            },
          ],
        })
      } else if (!existing.subject_levels.some((l) => l.id === level.id)) {
        existing.subject_levels.push({
          id: level.id,
          level_name: level.level_name,
          level_order: 0,
          price_per_hour: 0,
        })
      }
    })

    const subjectSummary =
      assignmentLevels.length === 0
        ? "-"
        : Array.from(subjectsMap.values())
            .map((s) => {
              const levels = s.subject_levels
                .map((l) => l.level_name)
                .sort((a, b) => a.localeCompare(b, "pl"))
                .join(", ")
              return levels ? `${s.name} · ${levels}` : s.name
            })
            .join("; ")

    return {
      parentInfo,
      dialogStudentParents,
      dialogStudentSubjects,
      dialogAllSubjects: Array.from(subjectsMap.values()),
      subjectSummary,
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <button
          type="button"
          onClick={() => router.push("/dashboard/tutorzy")}
          className="inline-flex items-center gap-1 transition-colors hover:text-primary"
        >
          <IconArrowLeft className="h-4 w-4" />
          Lista tutorów
        </button>
        <span className="text-border" aria-hidden="true">
          /
        </span>
        <h1 className="text-base font-semibold text-foreground">Szczegóły tutora</h1>
      </div>

      {/* Zone 1: Hero */}
      <section
        data-tour="tutor-detail-header"
        aria-label="Podsumowanie tutora"
        className="rounded-xl border bg-card p-6"
      >
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-semibold text-secondary-foreground">
              {getInitials(tutor.full_name)}
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  {tutor.full_name}
                </h2>
                <span
                  role="status"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                    isAvailableForSubmissions
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-red-100 text-red-900"
                  )}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      isAvailableForSubmissions ? "bg-emerald-700" : "bg-red-700"
                    )}
                    aria-hidden="true"
                  />
                  {isAvailableForSubmissions
                    ? "Dostępny na zgłoszenia"
                    : "Niedostępny na zgłoszenia"}
                </span>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{heroSubtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-6 sm:flex-nowrap xl:justify-end">
            <div className="flex items-center gap-4">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                  Stawka
                </p>
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {hourlyRateText}
                </p>
              </div>
              <div className="h-8 w-px bg-border" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                  Wolne sloty
                </p>
                <p className="text-lg font-semibold tabular-nums text-emerald-700">
                  {availableSlotsCount}
                </p>
              </div>
              <div className="h-8 w-px bg-border" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                  Uczniowie
                </p>
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {students.length}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button onClick={scrollToReservation} className="gap-2">
                <IconCalendarPlus className="h-4 w-4" />
                Zapisz ucznia
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    aria-label="Więcej akcji dla tutora"
                  >
                    <IconDotsVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
                    <IconPencil className="mr-2 h-4 w-4" />
                    Edytuj
                  </DropdownMenuItem>
                  {!availability && (
                    <DropdownMenuItem onClick={() => setAvailabilityReminderOpen(true)}>
                      <IconMail className="mr-2 h-4 w-4" />
                      {AVAILABILITY_LABELS.sendAvailabilityReminderButton}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </section>

      {/* Zone 2: Contact / Subjects / Bio + Availability */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-4">
          <article className="flex flex-col gap-4 rounded-xl border bg-card p-6">
            <header>
              <h3 className="text-lg font-semibold text-foreground">Kontakt</h3>
            </header>
            <dl className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground">
                    Adres e-mail
                  </dt>
                  <dd className="break-all text-sm text-foreground">{tutor.email}</dd>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  aria-label="Kopiuj adres e-mail"
                  onClick={() => copyToClipboard(tutor.email, tutor.email)}
                >
                  <IconCopy className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground">
                    Telefon
                  </dt>
                  <dd className="text-sm tabular-nums text-foreground">
                    {tutor.phone?.trim() || "—"}
                  </dd>
                </div>
                {tutor.phone?.trim() ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    aria-label="Kopiuj numer telefonu"
                    onClick={() => copyToClipboard(tutor.phone!.trim(), tutor.phone!.trim())}
                  >
                    <IconCopy className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>

              <div className="flex items-center justify-between border-t pt-3">
                <div>
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground">
                    Messenger
                  </dt>
                  <dd>
                    {tutor.messenger_url ? (
                      <a
                        href={tutor.messenger_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                      >
                        Otwórz czat na Facebooku
                        <IconExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-sm text-muted-foreground">Brak linku</span>
                    )}
                  </dd>
                </div>
              </div>
            </dl>
          </article>

          <article className="flex flex-col gap-4 rounded-xl border bg-card p-6">
            <header>
              <h3 className="text-lg font-semibold text-foreground">Przedmioty i poziomy</h3>
            </header>
            {tutorSubjectsGrouped.length === 0 ? (
              <p className="text-sm text-muted-foreground">Brak przypisanych przedmiotów</p>
            ) : (
              <div className="flex flex-col gap-2">
                {tutorSubjectsGrouped.map(({ subject, levels }) => {
                  const Icon = subjectIcon(subject.name)
                  return (
                    <div
                      key={subject.id ?? subject.name}
                      className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-card">
                        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      </div>
                      <div className="flex min-w-0 flex-col">
                        <span className="text-sm font-semibold text-foreground">
                          {subject.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {levels.join(" · ")}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </article>

          <article className="flex flex-col gap-2 rounded-xl border bg-card p-6">
            <header>
              <h3 className="text-lg font-semibold text-foreground">O tutorze</h3>
            </header>
            <p className="max-w-prose text-pretty text-sm leading-relaxed text-foreground">
              {tutor.bio?.trim() || "Brak opisu tutora."}
            </p>
          </article>
        </div>

        <section
          id="rezerwacja"
          data-tour="tutor-availability"
          className="flex flex-col gap-4 rounded-xl border bg-card p-6 lg:col-span-8"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold text-foreground">Dostępność w tygodniu</h3>
                {availability ? (
                  <span className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                    Wersja {availability.template.version} · Aktywna
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                {availability
                  ? `Kliknij zielony slot, aby zarezerwować lekcję. Ostatnia aktualizacja: ${formatDate(availability.template.updated_at)}.`
                  : "Brak aktywnego grafiku dostępności."}
              </p>
            </div>
            {availability ? (
              <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                {availableSlotsCount} slotów · {weeklyHours.toFixed(0)}h/tyg.
              </span>
            ) : null}
          </div>

          {availability ? (
            <div className="w-full overflow-x-auto pb-1">
              <TimeSlotGrid
                slots={availability.slots.map((slot) => ({
                  day: slot.day_of_week,
                  startTime: slot.start_time,
                  endTime: slot.end_time,
                  isAvailable: slot.is_available,
                }))}
                onSlotToggle={handleSlotClick}
                isEditing={false}
                bookedSlots={bookedSlots}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 py-8 text-center text-muted-foreground">
              <p>Brak danych o dostępności dla tego tutora</p>
              <Button variant="outline" onClick={() => setAvailabilityReminderOpen(true)}>
                <IconMail className="mr-2 h-4 w-4" />
                {AVAILABILITY_LABELS.sendAvailabilityReminderButton}
              </Button>
            </div>
          )}

          <div
            data-tour="tutor-reservation-guide"
            className="flex items-start gap-2 rounded-lg border bg-muted/40 px-4 py-3"
          >
            <IconInfoCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong className="font-medium text-foreground">Zapis ucznia:</strong> Kliknij
              zielony slot → wybierz ucznia i tryb (cykliczny/jednorazowy) → wyślij link PayU
              rodzicowi.
            </p>
          </div>
        </section>
      </div>

      {/* Zone 3: Students */}
      <section aria-label="Przypisani uczniowie" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">
            Uczniowie ({students.length})
          </h3>
        </div>

        {students.length === 0 ? (
          <div className="rounded-xl border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            Brak przypisanych uczniów
          </div>
        ) : (
          <div className="w-full overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Uczeń</TableHead>
                  <TableHead>Email rodzica</TableHead>
                  <TableHead>Telefon rodzica</TableHead>
                  <TableHead>Przedmiot i poziom</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => {
                  const {
                    parentInfo,
                    dialogStudentParents,
                    dialogStudentSubjects,
                    dialogAllSubjects,
                    subjectSummary,
                  } = renderStudentRowData(student)
                  const fullName = `${student.first_name} ${student.last_name}`.trim()

                  return (
                    <TableRow key={student.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
                            {getInitials(fullName)}
                          </span>
                          <StudentNameLink
                            student={student}
                            studentParents={dialogStudentParents}
                            studentSubjects={dialogStudentSubjects}
                            allSubjects={dialogAllSubjects}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {parentInfo.email?.trim() || "Brak emaila"}
                      </TableCell>
                      <TableCell>
                        {parentInfo.phone?.trim() ? (
                          <span className="text-sm tabular-nums">{parentInfo.phone}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2.5 py-1 text-[11px] font-semibold text-red-900">
                            <IconPhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Brak telefonu
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">{subjectSummary}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
      <TutorDetailDialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        tutor={tutorWithStats}
        tutorSubjects={tutorSubjects}
      />
      {selectedSlot && (
        <SlotReservationDialog
          open={reservationOpen}
          onClose={() => setReservationOpen(false)}
          tutorId={tutor.id}
          weekday={selectedSlot.day}
          startTime={selectedSlot.start}
          endTime={selectedSlot.end}
          assignedStudents={assignedStudents}
          tutorSubjects={tutorSubjectsForDialog}
          onReserved={handleReserved}
          onReservationCreated={({
            notificationContext: ctx,
          }: {
            notificationContext: ReservationNotificationContext
          }) => {
            setNotificationContext(ctx)
            setNotificationsOpen(true)
          }}
        />
      )}
      <ReservationNotificationsDialog
        open={notificationsOpen}
        onClose={() => {
          setNotificationsOpen(false)
          setNotificationContext(null)
        }}
        context={notificationContext}
      />
      <ConfirmDialog
        open={cancelDialogOpen}
        onOpenChange={(open) => {
          setCancelDialogOpen(open)
          if (!open) setSlotToCancel(null)
        }}
        title="Anulować rezerwację?"
        description={
          slotToCancel
            ? `Slot ${DAY_NAMES[slotToCancel.weekday as DayOfWeek]}, ${slotToCancel.start_time.substring(0, 5)}–${slotToCancel.end_time.substring(0, 5)} jest zarezerwowany dla ${getBookedSlotStudentName(slotToCancel)}. Czy na pewno chcesz anulować tę rezerwację?`
            : 'Czy na pewno chcesz anulować tę rezerwację?'
        }
        confirmText="Anuluj rezerwację"
        cancelText="Zostaw"
        onConfirm={handleConfirmCancel}
      />
      <ComposeSendDialog
        open={availabilityReminderOpen}
        onOpenChange={setAvailabilityReminderOpen}
        title={AVAILABILITY_LABELS.reminderAvailabilityDialog}
        description={`Tutor: ${tutor.full_name}`}
        defaultMessage={availabilityReminderMessage()}
        messagePlaceholder="Wpisz treść przypomnienia..."
        confirmLabel="Wyślij przypomnienie"
        stats={{
          totalRecipients: 1,
          emailAvailable: tutor.email?.trim() ? 1 : 0,
          smsAvailable: tutor.phone?.trim() ? 1 : 0,
          emailUnavailable: tutor.email?.trim() ? 0 : 1,
          smsUnavailable: tutor.phone?.trim() ? 0 : 1,
        }}
        onSend={async ({
          message,
          channel,
        }: {
          message: string
          channel: 'email' | 'sms' | 'both'
        }) => {
          try {
            const result = await sendAvailabilityReminderToTutor(tutor.id, channel, message)
            if (result.success) {
              toast.success('Wysłano przypomnienie o wypełnieniu grafiku')
              setAvailabilityReminderOpen(false)
            } else {
              toast.error(result.error || 'Nie udało się wysłać przypomnienia')
            }
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Nie udało się wysłać przypomnienia'
            )
          }
        }}
      />
    </div>
  )
}

