// Helper functions for availability calendar
// These are not server actions, just utility functions

import { format } from '@/lib/date-fns'
import { pl } from 'date-fns/locale'
import type { TimeSlot, DayOfWeek, CalendarSlot } from '@/lib/types/availability.types'
import { DEFAULT_WORKING_HOURS, SLOT_DURATION_MINUTES, DAY_NAMES } from '@/lib/types/availability.types'

/** Normalizuje czas do formatu HH:MM. */
export function normalizeSlotTime(time: string): string {
  return time.substring(0, 5)
}

/** Porównuje booked slot z dniem tygodnia i godziną rozpoczęcia (odporne na string/number weekday). */
export function slotMatchesWeekdayTime(
  slot: { weekday: number | string; start_time: string; status?: string },
  day: number,
  startTime: string
): boolean {
  return (
    Number(slot.weekday) === day &&
    normalizeSlotTime(slot.start_time) === normalizeSlotTime(startTime) &&
    (slot.status === undefined || slot.status === 'booked')
  )
}

/** Wyciąga cykliczny slot tygodniowy z daty sesji (zgodny z siatką kalendarza i Postgres TIMESTAMPTZ). */
export function extractWeeklySlotFromSession(
  sessionDate: string,
  durationMinutes: number = SLOT_DURATION_MINUTES
): { weekday: DayOfWeek; start_time: string; end_time: string } {
  const d = new Date(sessionDate)
  // Sesje z bazy są zapisywane jako (data + godzina slotu)::timestamptz — używamy UTC,
  // żeby godzina na siatce tygodniowej zgadzała się z booked_slots.start_time.
  const utcDay = d.getUTCDay()
  const weekday = (utcDay === 0 ? 7 : utcDay) as DayOfWeek
  const start_time = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  const endDate = new Date(d.getTime() + durationMinutes * 60_000)
  const end_time = `${String(endDate.getUTCHours()).padStart(2, '0')}:${String(endDate.getUTCMinutes()).padStart(2, '0')}`
  return { weekday, start_time, end_time }
}

/** Buduje ISO daty sesji w UTC dla wall-clock time (zgodnie z generate_sessions_for_booked_slot). */
export function buildSessionTimestampUtc(date: string, startTime: string): string {
  const [hours, minutes] = startTime.split(':').map(Number)
  return `${date}T${String(hours ?? 0).padStart(2, '0')}:${String(minutes ?? 0).padStart(2, '0')}:00.000Z`
}

function addUtcDays(base: Date, days: number): Date {
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days))
}

function formatUtcDateString(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function formatUtcSessionDateLabel(sessionDateIso: string): string {
  const d = new Date(sessionDateIso)
  const weekday = DAY_NAMES[(((d.getUTCDay() + 6) % 7) + 1) as DayOfWeek]
  const month = format(new Date(Date.UTC(2000, d.getUTCMonth(), 1)), 'MMMM', { locale: pl })
  return `${weekday}, ${d.getUTCDate()} ${month} ${d.getUTCFullYear()}`
}

/** Najbliższa data dla danego dnia tygodnia i godziny rozpoczęcia (1=pon … 7=nd). */
export function getNextOccurrenceForWeekday(
  weekday: DayOfWeek,
  startTime: string
): { date: string; dateLabel: string; sessionDateIso: string; weekdayLabel: string } {
  const now = new Date()
  const todayWeekday = (((now.getUTCDay() + 6) % 7) + 1) as DayOfWeek

  let daysToAdd = weekday - todayWeekday
  if (daysToAdd < 0) daysToAdd += 7

  const targetDate = addUtcDays(now, daysToAdd)
  const date = formatUtcDateString(targetDate)
  let sessionDateIso = buildSessionTimestampUtc(date, startTime)

  if (daysToAdd === 0 && new Date(sessionDateIso) <= now) {
    const nextDate = formatUtcDateString(addUtcDays(now, daysToAdd + 7))
    sessionDateIso = buildSessionTimestampUtc(nextDate, startTime)
    return {
      date: nextDate,
      dateLabel: formatUtcSessionDateLabel(sessionDateIso),
      sessionDateIso,
      weekdayLabel: DAY_NAMES[weekday],
    }
  }

  return {
    date,
    dateLabel: formatUtcSessionDateLabel(sessionDateIso),
    sessionDateIso,
    weekdayLabel: DAY_NAMES[weekday],
  }
}

// Generuj domyślny szablon dostępności
export function getDefaultAvailabilitySlots(): TimeSlot[] {
  const slots: TimeSlot[] = []

  const pad = (value: number) => value.toString().padStart(2, '0')

  const createSlots = (day: DayOfWeek, startHour: number, endHour: number, isAvailable: boolean) => {
    for (let hour = startHour; hour < endHour; hour++) {
      const start = `${pad(hour)}:00`
      const end = `${pad(hour + SLOT_DURATION_MINUTES / 60)}:00`
      slots.push({
        day,
        startTime: start,
        endTime: end,
        isAvailable,
      })
    }
  }

  for (let day = 1; day <= 5; day++) {
    createSlots(day as DayOfWeek, 8, 14, false)
    createSlots(day as DayOfWeek, 14, 21, true)
  }

  for (let day = 6; day <= 7; day++) {
    createSlots(day as DayOfWeek, 8, 9, false)
    createSlots(day as DayOfWeek, 9, 14, true)
    createSlots(day as DayOfWeek, 14, 21, false)
  }

  return slots
}

// Sprawdź czy slot jest w dozwolonych godzinach pracy
export function isWithinWorkingHours(day: DayOfWeek, time: string): boolean {
  const hour = parseInt(time.split(':')[0])

  const hours = day >= 1 && day <= 5 ? DEFAULT_WORKING_HOURS.weekday : DEFAULT_WORKING_HOURS.weekend
  const startHour = parseInt(hours.start.split(':')[0])
  const endHour = parseInt(hours.end.split(':')[0])

  return hour >= startHour && hour < endHour
}

const normalizeTime = (time: string) => time.slice(0, 5)

export interface GenerateCalendarSlotsParams {
  startDate: string // inclusive yyyy-mm-dd
  endDate: string // inclusive yyyy-mm-dd
  templateSlots: TimeSlot[]
  blockedWeekdayKeys?: Set<string> // `${weekday}-${HH:MM}`
  blockedDateKeys?: Set<string> // `${yyyy-mm-dd}-${HH:MM}`
}

export function generateCalendarSlots({
  startDate,
  endDate,
  templateSlots,
  blockedWeekdayKeys,
  blockedDateKeys,
}: GenerateCalendarSlotsParams): CalendarSlot[] {
  const result: CalendarSlot[] = []
  const start = new Date(startDate + 'T00:00:00')
  const end = new Date(endDate + 'T00:00:00')

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return result
  }

  const slotsByDay = templateSlots
    .filter((slot) => slot.isAvailable)
    .reduce<Record<DayOfWeek, { start: string; end: string }[]>>((acc, slot) => {
      const normalizedStart = normalizeTime(slot.startTime)
      const normalizedEnd = normalizeTime(slot.endTime)
      const day = slot.day
      if (!acc[day]) {
        acc[day] = []
      }
      acc[day].push({ start: normalizedStart, end: normalizedEnd })
      return acc
    }, {} as Record<DayOfWeek, { start: string; end: string }[]>)

  const current = new Date(start)
  while (current <= end) {
    // Use local date to avoid timezone issues
    const year = current.getFullYear()
    const month = String(current.getMonth() + 1).padStart(2, '0')
    const day = String(current.getDate()).padStart(2, '0')
    const isoDate = `${year}-${month}-${day}`
    
    // getDay() returns 0 (Sunday) to 6 (Saturday), we need 1 (Monday) to 7 (Sunday)
    const weekday = (((current.getDay() + 6) % 7) + 1) as DayOfWeek
    const daySlots = slotsByDay[weekday]

    if (daySlots?.length) {
      for (const slot of daySlots) {
        const weekdayKey = `${weekday}-${slot.start}`
        const dateKey = `${isoDate}-${slot.start}`

        const conflictBooked = blockedWeekdayKeys?.has(weekdayKey) ?? false
        const conflictRequested = blockedDateKeys?.has(dateKey) ?? false
        const isAvailable = !conflictBooked && !conflictRequested

        result.push({
          weekday,
          date: isoDate,
          startTime: slot.start,
          endTime: slot.end,
          isAvailable,
          conflicts: (conflictBooked || conflictRequested)
            ? {
                booked: conflictBooked || undefined,
                requested: conflictRequested || undefined,
              }
            : undefined,
        })
      }
    }

    current.setDate(current.getDate() + 1)
  }

  return result
}


