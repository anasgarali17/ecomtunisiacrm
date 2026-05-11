import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/auth-context'
import { hasSupabase } from '@/lib/supabase'
import { AuthShell, FullScreenSpinner, translateError } from '@/features/auth/auth-ui'

const CODE_LENGTH = 6
const RESEND_COOLDOWN_S = 30

export default function VerifyEmailPage() {
  const { user, loading, verifySignupOtp, resendSignupOtp } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''

  const [digits, setDigits] = useState<string[]>(() => Array(CODE_LENGTH).fill(''))
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendNotice, setResendNotice] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [done, setDone] = useState(false)
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  // Cooldown tick
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  // Auto-focus first box on mount
  useEffect(() => { inputs.current[0]?.focus() }, [])

  // After successful verification, redirect once user state propagates
  useEffect(() => {
    if (done && user) navigate('/', { replace: true })
  }, [done, user, navigate])

  if (loading) return <FullScreenSpinner />
  if (user && !done) return <Navigate to="/" replace />
  if (!email) return <Navigate to="/signup" replace />

  const code = digits.join('')

  const setDigitAt = (idx: number, value: string) => {
    setError(null)
    setDigits((prev) => {
      const next = [...prev]
      next[idx] = value
      return next
    })
  }

  const onChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '')
    if (!cleaned) {
      setDigitAt(idx, '')
      return
    }
    // Single character → put it in this box and move forward
    if (cleaned.length === 1) {
      setDigitAt(idx, cleaned)
      if (idx < CODE_LENGTH - 1) inputs.current[idx + 1]?.focus()
      return
    }
    // User typed/pasted multiple chars → distribute starting at idx
    const arr = cleaned.slice(0, CODE_LENGTH - idx).split('')
    setDigits((prev) => {
      const next = [...prev]
      arr.forEach((c, i) => { next[idx + i] = c })
      return next
    })
    const target = Math.min(CODE_LENGTH - 1, idx + arr.length)
    inputs.current[target]?.focus()
  }

  const onKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        setDigitAt(idx, '')
        return
      }
      if (idx > 0) {
        inputs.current[idx - 1]?.focus()
        setDigitAt(idx - 1, '')
      }
      return
    }
    if (e.key === 'ArrowLeft' && idx > 0) inputs.current[idx - 1]?.focus()
    if (e.key === 'ArrowRight' && idx < CODE_LENGTH - 1) inputs.current[idx + 1]?.focus()
  }

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!text) return
    e.preventDefault()
    setDigits(() => {
      const next = Array(CODE_LENGTH).fill('')
      text.split('').forEach((c, i) => { next[i] = c })
      return next
    })
    inputs.current[Math.min(CODE_LENGTH - 1, text.length - 1)]?.focus()
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (code.length < CODE_LENGTH) {
      setError(`Veuillez saisir le code à ${CODE_LENGTH} chiffres.`)
      return
    }
    setSubmitting(true)
    setError(null)
    const { error } = await verifySignupOtp(email, code)
    setSubmitting(false)
    if (error) {
      setError(translateError(error))
      // Clear and refocus on error so user can retry quickly
      setDigits(Array(CODE_LENGTH).fill(''))
      inputs.current[0]?.focus()
      return
    }
    setDone(true)
  }

  const onResend = async () => {
    if (cooldown > 0) return
    setResending(true)
    setError(null)
    setResendNotice(null)
    const { error } = await resendSignupOtp(email)
    setResending(false)
    if (error) {
      setError(translateError(error))
      return
    }
    setResendNotice('Nouveau code envoyé.')
    setCooldown(RESEND_COOLDOWN_S)
  }

  if (done) {
    return (
      <AuthShell title="Email vérifié" subtitle="Redirection vers votre tableau de bord…">
        <div
          className="mt-5 rounded-lg p-4 flex items-start gap-3"
          style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
        >
          <CheckCircle2 size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed">
            <p className="font-medium">Votre compte est activé.</p>
            <p className="mt-1 opacity-90">Bienvenue sur Vario CRM.</p>
          </div>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Vérifiez votre email"
      subtitle={`Entrez le code à ${CODE_LENGTH} chiffres envoyé à ${email}.`}
      footer={
        <p className="text-[12px] text-muted-foreground">
          <Link to="/signup" className="font-medium text-[var(--brand)] hover:underline inline-flex items-center gap-1">
            <ArrowLeft size={12} strokeWidth={2} />
            Modifier l'email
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
        <div>
          <label className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-2 block">
            Code de vérification
          </label>
          <div className="flex items-center justify-between gap-2">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputs.current[i] = el }}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                pattern="[0-9]*"
                maxLength={1}
                value={d}
                onChange={(e) => onChange(i, e.target.value)}
                onKeyDown={(e) => onKeyDown(i, e)}
                onPaste={onPaste}
                disabled={submitting || !hasSupabase}
                aria-label={`Chiffre ${i + 1}`}
                className="text-center font-mono font-semibold text-[18px] outline-none transition-all"
                style={{
                  width: 44,
                  height: 52,
                  borderRadius: 10,
                  border: `1.5px solid ${d ? 'var(--brand)' : 'var(--border)'}`,
                  background: 'var(--surface)',
                  color: 'var(--foreground)',
                  boxShadow: d ? '0 0 0 3px rgba(14, 45, 95, 0.18)' : 'none',
                }}
              />
            ))}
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

        {resendNotice && (
          <div
            className="rounded-lg p-3 flex items-start gap-2 text-xs"
            style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <Mail size={14} strokeWidth={2} className="mt-0.5 shrink-0" />
            <span>{resendNotice}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting || code.length < CODE_LENGTH || !hasSupabase}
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
              Vérification…
            </>
          ) : (
            'Vérifier'
          )}
        </Button>

        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            onClick={() => void onResend()}
            disabled={resending || cooldown > 0 || !hasSupabase}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {resending ? (
              <Loader2 size={11} strokeWidth={2} className="animate-spin" />
            ) : (
              <RefreshCw size={11} strokeWidth={2} />
            )}
            {cooldown > 0 ? `Renvoyer dans ${cooldown}s` : 'Renvoyer le code'}
          </button>
        </div>
      </form>
    </AuthShell>
  )
}
