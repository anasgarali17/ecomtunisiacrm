import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, hasSupabase } from '@/lib/supabase'

interface AuthValue {
  user: User | null
  session: Session | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>
}

const Ctx = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(hasSupabase)

  useEffect(() => {
    if (!hasSupabase) return

    let active = true
    supabase!.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase!.auth.onAuthStateChange((_event, s) => {
      if (!active) return
      setSession(s)
      setLoading(false)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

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
    // If "Confirm email" is enabled in Supabase, no session is returned and
    // the user has to click the confirmation link first.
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

  const value: AuthValue = {
    user: session?.user ?? null,
    session,
    loading,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
