import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'
import { AuthShell, FullScreenSpinner, PasswordStrength, translateError } from '@/features/auth/auth-ui'

// This page is reached via the link Supabase sends after a password reset request.
// The link contains a recovery token that the supabase-js client picks up
// (detectSessionInUrl is enabled), establishing a temporary session for password change.
export default function ResetPasswordPage() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  // After success, redirect to login after a short delay so the message has time to be read.
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => navigate('/login', { replace: true }), 2500)
    return () => clearTimeout(t)
  }, [done, navigate])

  if (loading) return <FullScreenSpinner />

  // No active recovery session (link expired or opened in a different browser)
  if (!user && hasSupabase) {
    return (
      <AuthShell
        title="Lien invalide ou expiré"
        subtitle="Le lien de réinitialisation n'est plus valide."
        footer={
          <p className="text-[12px] text-muted-foreground">
            <Link to="/login" className="font-medium text-[var(--brand)] hover:underline">
              ← Retour à la connexion
            </Link>
          </p>
        }
      >
        <div
          className="mt-5 rounded-lg p-4 flex items-start gap-3"
          style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}
        >
          <AlertCircle size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed">
            Le lien a peut-être expiré (durée de vie : 1 heure) ou il a déjà été utilisé.
            Demandez-en un nouveau.
          </div>
        </div>
        <Link
          to="/forgot-password"
          className="block text-center mt-4 h-10 leading-10 rounded-md text-xs font-semibold"
          style={{
            background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
            color: '#fff',
          }}
        >
          Demander un nouveau lien
        </Link>
      </AuthShell>
    )
  }

  if (done) {
    return (
      <AuthShell title="Mot de passe modifié" subtitle="Redirection vers la connexion…">
        <div
          className="mt-5 rounded-lg p-4 flex items-start gap-3"
          style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
        >
          <CheckCircle2 size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed">
            <p className="font-medium">Votre mot de passe a été mis à jour.</p>
            <p className="mt-1 opacity-90">Vous allez être redirigé vers la connexion.</p>
          </div>
        </div>
      </AuthShell>
    )
  }

  // Demo mode: no auth wired
  if (!hasSupabase) {
    return <Navigate to="/login" replace />
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    setSubmitting(true)
    const { error } = await updatePassword(password)
    setSubmitting(false)
    if (error) {
      setError(translateError(error))
      return
    }
    setDone(true)
  }

  return (
    <AuthShell
      title="Nouveau mot de passe"
      subtitle="Choisissez un mot de passe sécurisé."
    >
      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <div>
          <label
            htmlFor="password"
            className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-1.5 block"
          >
            Nouveau mot de passe
          </label>
          <div className="relative">
            <Lock
              size={14}
              strokeWidth={1.75}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground"
            />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="8 caractères minimum"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              className="pl-9 pr-9"
              required
              minLength={8}
              autoFocus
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
          <PasswordStrength value={password} />
        </div>

        <div>
          <label
            htmlFor="confirm"
            className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-1.5 block"
          >
            Confirmer
          </label>
          <div className="relative">
            <Lock
              size={14}
              strokeWidth={1.75}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground"
            />
            <Input
              id="confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={submitting}
              className="pl-9"
              required
            />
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
          disabled={submitting}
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
              Mise à jour…
            </>
          ) : (
            'Mettre à jour'
          )}
        </Button>
      </form>
    </AuthShell>
  )
}
