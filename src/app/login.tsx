import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, AlertCircle, Info, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'
import { AuthShell, Field, FullScreenSpinner, translateError } from '@/features/auth/auth-ui'

export default function LoginPage() {
  const { user, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { from?: string; email?: string; notice?: string } | null
  const from = state?.from ?? '/'

  const [email, setEmail] = useState(state?.email ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(state?.notice ?? null)

  if (loading) return <FullScreenSpinner />
  if (user) return <Navigate to={from} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    if (!email.trim() || !password) {
      setError('Veuillez saisir votre email et mot de passe.')
      return
    }
    setSubmitting(true)
    const { error } = await signIn(email.trim(), password)
    setSubmitting(false)
    if (error) {
      setError(translateError(error))
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à votre espace Vario CRM."
      footer={
        <p className="text-[12px] text-muted-foreground">
          Pas de compte ?{' '}
          <Link to="/signup" className="font-medium text-[var(--brand)] hover:underline">
            Créer un compte
          </Link>
        </p>
      }
    >
      {!hasSupabase && (
        <div
          className="mt-4 rounded-lg p-3 flex items-start gap-2 text-xs"
          style={{ background: 'var(--amber-bg)', color: 'var(--amber-fg)' }}
        >
          <AlertCircle size={14} strokeWidth={2} className="mt-0.5 shrink-0" />
          <span>
            Supabase n'est pas configuré. Ajoutez <code className="font-mono">VITE_SUPABASE_URL</code> et{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> dans votre <code className="font-mono">.env</code>.
          </span>
        </div>
      )}

      {notice && (
        <div
          className="mt-4 rounded-lg p-3 flex items-start gap-2 text-xs"
          style={{ background: 'rgba(0,120,255,0.08)', color: 'var(--brand)' }}
        >
          <Info size={14} strokeWidth={2} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <Field icon={Mail} label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="vous@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting || !hasSupabase}
            className="pl-9"
            required
          />
        </Field>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground"
            >
              Mot de passe
            </label>
            <Link
              to="/forgot-password"
              className="text-[11px] font-medium text-[var(--brand)] hover:underline"
            >
              Oublié ?
            </Link>
          </div>
          <div className="relative">
            <Lock
              size={14}
              strokeWidth={1.75}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground"
            />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting || !hasSupabase}
              className="pl-9 pr-9"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              tabIndex={-1}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]"
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showPassword ? <EyeOff size={14} strokeWidth={1.75} /> : <Eye size={14} strokeWidth={1.75} />}
            </button>
          </div>
        </div>

        {error && (
          <div
            className="rounded-lg p-3 flex items-start gap-2 text-xs"
            style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}
          >
            <AlertCircle size={14} strokeWidth={2} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting || !hasSupabase}
          className="w-full h-10 mt-2"
          style={{
            background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
            color: '#fff',
            border: 'none',
          }}
        >
          {submitting ? (
            <>
              <Loader2 size={14} strokeWidth={2.2} className="animate-spin" />
              Connexion…
            </>
          ) : (
            'Se connecter'
          )}
        </Button>
      </form>
    </AuthShell>
  )
}
