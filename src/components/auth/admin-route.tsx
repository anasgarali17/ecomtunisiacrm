import { Navigate } from 'react-router-dom'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth()
  if (!hasSupabase) return <>{children}</>
  if (!isAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}

export function ManagerRoute({ children }: { children: React.ReactNode }) {
  const { isManager } = useAuth()
  if (!hasSupabase) return <>{children}</>
  if (!isManager) return <Navigate to="/" replace />
  return <>{children}</>
}
