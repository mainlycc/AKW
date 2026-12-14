'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTutorialOptional } from '@/components/tutorials/tutorial-provider'

/**
 * Auto-starts onboarding only for first-time users (never finished/skipped,
 * still on step 0). Closing mid-tour must not reopen the tour on every login.
 * Tutors are sent to /dashboard/profil first (subject + level selection).
 */
export function OnboardingTrigger() {
  const pathname = usePathname()
  const router = useRouter()
  const tutorial = useTutorialOptional()
  const hasTriggered = useRef(false)
  const redirecting = useRef(false)

  const isRunning = tutorial?.isRunning ?? false
  const role = tutorial?.role
  const completed = tutorial?.progress.completed ?? false
  const skipped = tutorial?.progress.skipped ?? false
  const step = tutorial?.progress.step ?? 0
  const startTour = tutorial?.startTour

  useEffect(() => {
    if (!startTour || hasTriggered.current) return
    if (isRunning) return
    if (completed || skipped) return
    // Już kiedyś otwarty/przerwany — nie wymuszaj przy każdym logowaniu.
    if (step > 0) return

    const isTutor = role === 'tutor'

    if (isTutor) {
      if (pathname === '/dashboard' && !redirecting.current) {
        redirecting.current = true
        router.replace('/dashboard/profil')
        return
      }
      if (pathname !== '/dashboard/profil') return
    } else if (pathname !== '/dashboard') {
      return
    }

    hasTriggered.current = true
    const timer = window.setTimeout(() => {
      void startTour()
    }, 250)

    return () => window.clearTimeout(timer)
  }, [pathname, router, startTour, isRunning, role, completed, skipped, step])

  return null
}
