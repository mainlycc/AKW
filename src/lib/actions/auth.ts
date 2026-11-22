'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getUser as getCachedUser, getUserProfile as getCachedUserProfile } from '@/lib/auth/session'

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}

/** Re-export request-cached helpers for server actions / RSC. */
export async function getUser() {
  return getCachedUser()
}

export async function getUserProfile() {
  return getCachedUserProfile()
}
