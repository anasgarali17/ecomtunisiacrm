import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, hasSupabase } from '@/lib/supabase'

export type UserRole = 'admin' | 'manager' | 'agent'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: UserRole
  page_ids: string[]
}

interface AuthValue {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  isAdmin: boolean
  isManager: boolean
  accessiblePageIds: string[] | 'all'
  refreshProfile: () => Promise<void>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: string | null; needsConfirmation: boolean; userExists?: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>
  verifySignupOtp: (email: string, token: string) => Promise<{ error: string | null }>
  resendSignupOtp: (email: string) => Promise<{ error: string | null }>
}

const Ctx = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(hasSupabase)
  const [profile, setProfile] = useState<Profile | null>(null)

  const fetchProfile = async (userId: string | undefined) => {
    if (!hasSupabase || !userId) { setProfile(null); return }
    const { data, error } = await supabase!
      .from('profiles')
      .select('id,email,full_name,role,page_ids')
      .eq('id', userId)
      .maybeSingle()
    if (error) {
      // eslint-disable-next-line no-console
      console.warn('[auth] profile fetch failed:', error.message)
      setProfile(null)
      return
    }
    setProfile(data as Profile | null)
  }

  useEffect(() => {
    if (!hasSupabase) return

    let active = true
    supabase!.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
      void fetchProfile(data.session?.user?.id)
    })
    const { data: sub } = supabase!.auth.onAuthStateChange((_event, s) => {
      if (!active) return
      setSession(s)
      setLoading(false)
      void fetchProfile(s?.user?.id)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  // Live-update the profile row when admins change role / page_ids
  useEffect(() => {
    if (!hasSupabase || !session?.user?.id) return
    const channel = supabase!
      .channel(`profile-${session.user.id}`)
      .on(
        'postgres_changes' as any,
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${session.user.id}` },
        (payload: any) => setProfile(payload.new as Profile),
      )
      .subscribe()
    return () => { supabase!.removeChannel(channel) }
  }, [session?.user?.id])

  const signIn = async (email: string, password: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré' }
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  const signUp = async (email: string, password: string, fullName?: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré', needsConfirmation: false }
    const { data, error } = await supabase!.auth.signUp({
      email,
      password,
      options: {
        data: fullName ? { full_name: fullName } : undefined,
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) return { error: error.message, needsConfirmation: false }
    if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
      return { error: 'Cet email est déjà utilisé.', needsConfirmation: false, userExists: true }
    }
    const needsConfirmation = !data.session
    return { error: null, needsConfirmation }
  }

  const signOut = async () => {
    if (!hasSupabase) return
    await supabase!.auth.signOut()
  }

  const resetPassword = async (email: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré' }
    const { error } = await supabase!.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error?.message ?? null }
  }

  const updatePassword = async (newPassword: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré' }
    const { error } = await supabase!.auth.updateUser({ password: newPassword })
    return { error: error?.message ?? null }
  }

  const verifySignupOtp = async (email: string, token: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré' }
    const { error } = await supabase!.auth.verifyOtp({ email, token, type: 'signup' })
    return { error: error?.message ?? null }
  }

  const resendSignupOtp = async (email: string) => {
    if (!hasSupabase) return { error: 'Supabase non configuré' }
    const { error } = await supabase!.auth.resend({ type: 'signup', email })
    return { error: error?.message ?? null }
  }

  const user = session?.user ?? null
  const jwtRole = (user?.app_metadata?.role ?? user?.user_metadata?.role) as string | undefined
  const role: string | undefined = profile?.role ?? jwtRole
  const isAdmin = !hasSupabase || role === 'admin'
  const isManager = !hasSupabase || role === 'admin' || role === 'manager'
  const accessiblePageIds: string[] | 'all' =
    !hasSupabase || loading || isAdmin
      ? 'all'
      : profile?.page_ids ?? []

  const refreshProfile = async () => { await fetchProfile(user?.id) }

  const value: AuthValue = {
    user,
    session,
    profile,
    loading,
    isAdmin,
    isManager,
    accessiblePageIds,
    refreshProfile,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    verifySignupOtp,
    resendSignupOtp,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
