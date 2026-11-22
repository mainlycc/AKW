import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { AppFooter } from "@/components/app-footer"
import { Card } from "@/components/ui/card"
import { getUserProfile } from "@/lib/auth/session"
import { getUnreadCount } from "@/lib/notifications/queries"
import { redirect } from "next/navigation"
import { SentryUserProvider } from "@/components/sentry-user-provider"
import { TutorialProvider } from "@/components/tutorials/tutorial-provider"
import { OnboardingTrigger } from "@/components/tutorials/onboarding-trigger"
import { PendingSessionsBanner } from "@/components/pending-sessions-banner"
import type { UserRole } from "@/lib/types/database.types"

function onboardingFromProfile(profile: {
  onboarding_completed_at?: string | null
  onboarding_skipped_at?: string | null
  onboarding_step?: number | null
} | null) {
  if (!profile) {
    return { completed: false, skipped: false, step: 0 }
  }
  return {
    completed: Boolean(profile.onboarding_completed_at),
    skipped: Boolean(profile.onboarding_skipped_at),
    step: profile.onboarding_step ?? 0,
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  let profile
  try {
    profile = await getUserProfile()
  } catch (error) {
    console.error('[DashboardLayout] Error fetching user profile:', error)
    profile = null
  }

  if (!profile) {
    redirect('/login')
  }

  const userData = {
    name: profile.full_name || profile.email?.split('@')[0] || 'Użytkownik',
    email: profile.email || '',
    role: profile.role || 'tutor',
  }

  let initialUnreadCount = 0
  try {
    initialUnreadCount = await getUnreadCount()
  } catch (error) {
    console.error('[DashboardLayout] Error fetching unread notifications:', error)
  }

  const userRole = userData.role as UserRole
  const isTutorialRole = userRole === 'admin' || userRole === 'tutor'
  const onboardingProgress = isTutorialRole
    ? onboardingFromProfile(profile)
    : { completed: false, skipped: false, step: 0 }

  const dashboardContent = (
    <>
      {isTutorialRole ? <OnboardingTrigger /> : null}
      <SiteHeader initialUnreadCount={initialUnreadCount} />
      <div className="flex flex-1 flex-col gap-4 p-2 sm:p-4 pt-2 sm:pt-4" data-tour="page-main">
        {userData.role === 'tutor' && profile.id ? (
          <PendingSessionsBanner tutorId={profile.id} />
        ) : null}
        {children}
      </div>
    </>
  )

  return (
    <SidebarProvider>
      <SentryUserProvider userId={profile.id} email={userData.email} role={userData.role} />
      <AppSidebar user={userData} />
      <SidebarInset className="flex flex-col min-h-screen">
        <Card className="m-2 sm:m-4 flex flex-1 flex-col overflow-hidden py-0">
          {isTutorialRole ? (
            <TutorialProvider
              userId={profile.id}
              role={userRole}
              initialProgress={onboardingProgress}
            >
              {dashboardContent}
            </TutorialProvider>
          ) : (
            dashboardContent
          )}
        </Card>
        <AppFooter />
      </SidebarInset>
    </SidebarProvider>
  )
}
