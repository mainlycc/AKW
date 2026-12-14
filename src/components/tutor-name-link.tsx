'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'

interface TutorNameLinkProps {
  tutorId: string
  name: string
  className?: string
  /** When embedded in a clickable row, prevent the row handler from firing. */
  stopPropagation?: boolean
}

export function TutorNameLink({
  tutorId,
  name,
  className,
  stopPropagation = true,
}: TutorNameLinkProps) {
  if (!tutorId || !name?.trim()) {
    return <span className={className}>{name || '—'}</span>
  }

  return (
    <Link
      href={`/dashboard/tutorzy/${tutorId}`}
      className={cn('hover:underline', className)}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation()
      }}
    >
      {name}
    </Link>
  )
}
