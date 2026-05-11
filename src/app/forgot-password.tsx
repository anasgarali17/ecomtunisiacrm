import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mail, AlertCircle, CheckCircle2, Loader2, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'
import { AuthShell, Field, translateError } from '@/features/auth/auth-ui'

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth()

  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Veuillez saisir votre adresse email.')
      return
    }
    setSubmitting(true)
    const { error } = await resetPassword(email.trim())
    setSubmitting(false)
    if (error) {
      setError(translateError(error))
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell
        title="Email envoyé"
        subtitle="Suivez les instructions reçues par email."
        footer={
          <p className="text-[12px] text-muted-foreground">
            <Link to="/login" className="font-medium text-[var(--brand)] hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={12} strokeWidth={2} />
              Retour à la connexion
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
            <p className="font-medium">Lien envoyé à {email}</p>
            <p className="mt-1 opacity-90">
              Cliquez sur le lien dans l'email pour définir un nouveau mot de passe. Le lien est valide pendant 1 heure.
              Vérifiez aussi vos spams.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setSent(false); setEmail('') }}
          className="text-[11px] text-[var(--brand)] hover:underline mt-3"
        >
          Pas reçu ? Renvoyer
        </button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Entrez votre email pour recevoir un lien de réinitialisation."
      footer={
        <p className="text-[12px] text-muted-foreground">
          <Link to="/login" className="font-medium text-[var(--brand)] hover:underline inline-flex items-center gap-1">
            <ArrowLeft size={12} strokeWidth={2} />
            Retour à la connexion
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
              Envoi…
            </>
          ) : (
            'Envoyer le lien'
          )}
        </Button>
      </form>
    </AuthShell>
  )
}
