import { Zap, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-8"
      style={{
        background:
          'radial-gradient(1200px 600px at 80% -10%, rgba(0, 198, 255, 0.18), transparent 60%),' +
          'radial-gradient(900px 600px at -10% 110%, rgba(0, 120, 255, 0.18), transparent 60%),' +
          'var(--bg)',
      }}
    >
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2 mb-8">
          <div
            className="flex items-center justify-center"
            style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, #00C6FF 0%, #0078FF 100%)',
              color: '#fff',
              boxShadow: '0 4px 12px rgba(0, 120, 255, 0.25)',
            }}
          >
            <Zap size={18} strokeWidth={2.2} />
          </div>
          <div className="font-semibold text-foreground tracking-tight text-[18px]">
            Vario <span className="text-muted-foreground font-normal">CRM</span>
          </div>
        </div>

        <div
          className="rounded-2xl border p-7"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: '0 1px 0 rgba(0,0,0,0.02), 0 8px 24px -8px rgba(15, 23, 42, 0.08)',
          }}
        >
          <h1 className="text-[20px] font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          {children}
        </div>

        {footer && <div className="mt-4 text-center">{footer}</div>}

        <p className="text-[11px] text-muted-foreground text-center mt-4">
          © {new Date().getFullYear()} Vario CRM
        </p>
      </div>
    </div>
  )
}

export function Field({
  icon: Icon,
  label,
  htmlFor,
  children,
}: {
  icon: any
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-1.5 block"
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          size={14}
          strokeWidth={1.75}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground"
        />
        {children}
      </div>
    </div>
  )
}

export function FullScreenSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground gap-2">
      <Loader2 size={16} strokeWidth={1.75} className="animate-spin" />
      Chargement…
    </div>
  )
}

export function translateError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login') || m.includes('invalid credentials')) {
    return 'Email ou mot de passe incorrect.'
  }
  if (m.includes('email not confirmed')) {
    return 'Email non confirmé. Vérifiez votre boîte de réception.'
  }
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'Un compte existe déjà avec cet email. Connectez-vous ou utilisez "Mot de passe oublié".'
  }
  if (m.includes('password should be at least')) {
    return 'Le mot de passe doit contenir au moins 6 caractères.'
  }
  if (m.includes('weak password') || m.includes('password is too')) {
    return 'Mot de passe trop faible. Utilisez au moins 8 caractères avec chiffres et lettres.'
  }
  if (m.includes('invalid email') || m.includes('email address') && m.includes('invalid')) {
    return 'Adresse email invalide.'
  }
  if (m.includes('rate') || m.includes('too many')) {
    return 'Trop de tentatives. Patientez quelques minutes.'
  }
  if (m.includes('network') || m.includes('fetch')) {
    return 'Erreur réseau. Vérifiez votre connexion.'
  }
  if (m.includes('expired') || m.includes('invalid token')) {
    return 'Le lien a expiré ou n\'est plus valide. Demandez un nouveau lien.'
  }
  return msg
}

export function PasswordStrength({ value }: { value: string }) {
  const score = strengthScore(value)
  const label = ['Très faible', 'Faible', 'Moyen', 'Bon', 'Excellent'][score]
  const color = ['#EF4444', '#F59E0B', '#F59E0B', '#10B981', '#10B981'][score]
  if (!value) return null
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="flex-1 flex h-1 rounded-full overflow-hidden border border-[var(--border)]">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex-1"
            style={{ background: i <= score ? color : 'transparent', transition: 'background 0.2s' }}
          />
        ))}
      </div>
      <span className="text-[10px] font-medium tabular shrink-0" style={{ color }}>{label}</span>
    </div>
  )
}

function strengthScore(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return Math.min(4, score) as 0 | 1 | 2 | 3 | 4
}
