import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

/**
 * Request-scoped auth helpers (React.cache).
 * Keep this module free of 'use server' so cache() works across RSC tree.
 */

export const getUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})

export const getUserProfile = cache(async () => {
  try {
    const user = await getUser()
    if (!user) return null

    const supabase = await createClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('[getUserProfile] Error getting profile:', profileError)
      return null
    }

    return profile
  } catch (error) {
    console.error('[getUserProfile] Unexpected error:', error)
    return null
  }
})
