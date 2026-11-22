'use client'

import { memo } from 'react'
import { cn } from '@/lib/utils'
import type { DayOfWeek } from '@/lib/types/availability.types'

interface DayColumnProps {
  day: DayOfWeek
  startTime: string
  endTime: string
  isAvailable: boolean
  isBooked?: boolean
  isFirstLesson?: boolean
  bookedLabel?: string
  isEditing?: boolean
  onToggle: (day: DayOfWeek, startTime: string, endTime: string) => void
}

function DayColumnComponent({
  day,
  startTime,
  endTime,
  isAvailable,
  isBooked = false,
  isFirstLesson = false,
  bookedLabel,
  isEditing = true,
  onToggle,
}: DayColumnProps) {
  const bookedStatusLabel = isFirstLesson
    ? `Pierwsza lekcja${bookedLabel ? ' · ' + bookedLabel : ''}`
    : `Zarezerwowany${bookedLabel ? ' · ' + bookedLabel : ''}`

  return (
    <button
      type="button"
      onClick={() => onToggle(day, startTime, endTime)}
      className={cn(
        'h-6 w-full rounded border-2 transition-colors duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70',
        isEditing && 'hover:scale-105 cursor-pointer',
        !isEditing && 'cursor-pointer',
        isBooked
          ? isFirstLesson
            ? 'bg-amber-400/35 border-amber-500 hover:bg-amber-400/45'
            : 'bg-purple-500/20 border-purple-500 hover:bg-purple-500/30'
          : isAvailable
            ? cn(
                'bg-green-500/20 border-green-500',
                isEditing ? 'hover:bg-green-500/30' : 'hover:bg-green-500/30 active:bg-green-500/40'
              )
            : cn(
                'bg-muted border-border',
                isEditing && 'hover:bg-muted/80'
              )
      )}
      title={`${startTime} - ${endTime}: ${isBooked ? bookedStatusLabel : (isAvailable ? 'Dostępny' : 'Niedostępny')}`}
    >
      {isBooked && (
        <span className="block w-full px-1 text-[10px] leading-4 text-foreground/90 truncate text-center">
          {bookedLabel}
        </span>
      )}
    </button>
  )
}

export const DayColumn = memo(DayColumnComponent)
