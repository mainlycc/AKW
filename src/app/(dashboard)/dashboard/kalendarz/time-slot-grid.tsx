'use client'

import { useMemo } from 'react'
import { DayColumn } from './day-column'
import type { TimeSlot, DayOfWeek } from '@/lib/types/availability.types'
import type { BookedSlot } from '@/lib/types/booked-slots.types'
import { DAY_NAMES_SHORT } from '@/lib/types/availability.types'
import { slotMatchesWeekdayTime } from '@/lib/utils/availability-helpers'

interface TimeSlotGridProps {
  slots: TimeSlot[]
  isEditing?: boolean
  onSlotToggle: (day: DayOfWeek, startTime: string, endTime: string) => void
  bookedSlots?: BookedSlot[]
}

const DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 7]

function generateTimeSlotsForDay(day: DayOfWeek) {
  const isWeekend = day === 6 || day === 7
  const startHour = isWeekend ? 8 : 13
  const endHour = 21
  const timeSlots: { start: string; end: string }[] = []

  for (let hour = startHour; hour < endHour; hour++) {
    timeSlots.push({
      start: `${hour.toString().padStart(2, '0')}:00`,
      end: `${(hour + 1).toString().padStart(2, '0')}:00`,
    })
  }

  return timeSlots
}

const TIME_SLOTS_BY_DAY: Record<DayOfWeek, { start: string; end: string }[]> = {
  1: generateTimeSlotsForDay(1),
  2: generateTimeSlotsForDay(2),
  3: generateTimeSlotsForDay(3),
  4: generateTimeSlotsForDay(4),
  5: generateTimeSlotsForDay(5),
  6: generateTimeSlotsForDay(6),
  7: generateTimeSlotsForDay(7),
}

const HOURS = Array.from({ length: 13 }, (_, idx) => 8 + idx)

export function TimeSlotGrid({ slots, isEditing = true, onSlotToggle, bookedSlots = [] }: TimeSlotGridProps) {
  const slotsByKey = useMemo(() => {
    const map = new Map<string, TimeSlot>()
    for (const s of slots) {
      const start = s.startTime.substring(0, 5)
      const end = s.endTime.substring(0, 5)
      map.set(`${s.day}-${start}-${end}`, s)
    }
    return map
  }, [slots])

  return (
    <div className="w-full">
      <div className="w-full">
        <div className="grid grid-cols-8 gap-0.5 mb-2 w-full">
          <div className="text-xs font-medium text-muted-foreground p-1.5 text-right">
            Czas
          </div>
          {DAYS.map((day) => (
            <div key={day} className="text-center p-1.5">
              <div className="text-xs font-medium">{DAY_NAMES_SHORT[day]}</div>
              <div className="text-[10px] text-muted-foreground">
                {day <= 5 ? '13-21' : '8-21'}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-0.5 w-full py-1">
          {HOURS.map((hour) => {
            const rowStart = `${hour.toString().padStart(2, '0')}:00`

            return (
              <div key={rowStart} className="grid grid-cols-8 gap-0.5 w-full">
                <div className="flex items-center justify-end pr-1.5 text-xs text-muted-foreground">
                  {rowStart}
                </div>

                {DAYS.map((day) => {
                  const dayTimeSlots = TIME_SLOTS_BY_DAY[day]
                  const currentSlot = dayTimeSlots.find((s) => s.start === rowStart)

                  if (!currentSlot) {
                    return (
                      <div
                        key={`${day}-${rowStart}`}
                        className="h-6 bg-muted/30 rounded cursor-not-allowed"
                        title="Poza godzinami pracy"
                      />
                    )
                  }

                  const existingSlot = slotsByKey.get(
                    `${day}-${currentSlot.start}-${currentSlot.end}`
                  )
                  const isAvailable = existingSlot?.isAvailable ?? false

                  const bookedAtSlot = bookedSlots.filter((b) =>
                    slotMatchesWeekdayTime(b, day, currentSlot.start)
                  )
                  const isBooked = bookedAtSlot.length > 0
                  const matched = bookedAtSlot[0]
                  const isFirstLesson = Boolean(matched?.is_first_lesson)
                  type BookedSlotWithAssignment = BookedSlot & {
                    student_assignments?: {
                      students?: { id: string; first_name: string; last_name: string } | null
                      subjects?: { id: string; name: string } | null
                      subject_levels?: { id: string; level_name: string } | null
                    } | null
                  }

                  const bookedLabel = isBooked
                    ? (() => {
                        const slotWith: BookedSlotWithAssignment = matched as BookedSlotWithAssignment
                        const stud = slotWith?.student_assignments?.students
                        if (stud?.first_name || stud?.last_name) {
                          const first = stud?.first_name ?? ''
                          const last = stud?.last_name ?? ''
                          return `${first} ${last}`.trim()
                        }
                        return ''
                      })()
                    : undefined

                  return (
                    <DayColumn
                      key={`${day}-${currentSlot.start}`}
                      day={day}
                      startTime={currentSlot.start}
                      endTime={currentSlot.end}
                      isAvailable={isAvailable}
                      isBooked={isBooked}
                      isFirstLesson={isFirstLesson}
                      bookedLabel={bookedLabel}
                      isEditing={isEditing}
                      onToggle={onSlotToggle}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>

        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-green-500/20 border-2 border-green-500 rounded" />
            <span>Dostępny</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-muted border-2 border-border rounded" />
            <span>Niedostępny</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-purple-500/20 border-2 border-purple-500 rounded" />
            <span>Zarezerwowany (uczeń)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-amber-400/35 border-2 border-amber-500 rounded" />
            <span>Pierwsza lekcja</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-muted/30 rounded" />
            <span>Poza godzinami</span>
          </div>
        </div>
      </div>
    </div>
  )
}
