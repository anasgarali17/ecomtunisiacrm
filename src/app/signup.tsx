import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Mail, Lock, User as UserIcon, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'
import { AuthShell, Field, FullScreenSpinner, PasswordStrength, translateError } from '@/features/auth/auth-ui'

export default function SignUpPage() {
  const { user, loading, signUp } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmationSent, setConfirmationSent] = useState(false)

  if (loading) return <FullScreenSpinner />
  if (user) return <Navigate to="/" replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Veuillez remplir tous les champs.')
      return
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }

    setSubmitting(true)
    const { error, needsConfirmation } = await signUp(email.trim(), password, fullName.trim() || undefined)
    setSubmitting(false)

    if (error) {
      setError(translateError(error))
      return
    }
    if (needsConfirmation) {
      setConfirmationSent(true)
      return
    }
    navigate('/', { replace: true })
  }

  if (confirmationSent) {
    return (
      <AuthShell
        title="Vérifiez vos emails"
        subtitle="Un lien de confirmation a été envoyé."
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
          style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
        >
          <CheckCircle2 size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed">
            <p className="font-medium">Email envoyé à {email}</p>
            <p className="mt-1 opacity-90">
              Cliquez sur le lien dans l'email pour activer votre compte. Vérifiez aussi vos spams.
            </p>
          </div>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Démarrez avec Vario CRM en 30 secondes."
      footer={
        <p className="text-[12px] text-muted-foreground">
          Déjà un compte ?{' '}
          <Link to="/login" className="font-medium text-[var(--brand)] hover:underline">
            Se connecter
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
          <span>Supabase n'est pas configuré.</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <Field icon={UserIcon} label="Nom complet" htmlFor="full-name">
          <Input
            id="full-name"
            type="text"
            autoComplete="name"
            placeholder="Anas Garali"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={submitting || !hasSupabase}
            className="pl-9"
          />
        </Field>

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
          <label
            htmlFor="password"
            className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-1.5 block"
          >
            Mot de passe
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
              disabled={submitting || !hasSupabase}
              className="pl-9 pr-9"
              required
              minLength={8}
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

        <Field icon={Lock} label="Confirmer le mot de passe" htmlFor="confirm">
          <Input
            id="confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={submitting || !hasSupabase}
            className="pl-9"
            required
          />
        </Field>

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
            background: 'linear-gradient(135deg, #00C6FF 0%, #0078FF 100%)',
            color: '#fff',
            border: 'none',
          }}
        >
          {submitting ? (
            <>
              <Loader2 size={14} strokeWidth={2.2} className="animate-spin" />
              Création…
            </>
          ) : (
            'Créer mon compte'
          )}
        </Button>

        <p className="text-[10px] text-muted-foreground text-center mt-3">
          En créant un compte, vous acceptez nos{' '}
          <Link to="/privacy" className="underline hover:text-foreground">
            conditions et la politique de confidentialité
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  )
}
