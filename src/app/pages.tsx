import { useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Facebook, Plus, MoreHorizontal, MessageSquare, ShoppingBag, Activity, Check } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PageEntry {
  id: string
  name: string
  handle: string
  status: 'connected' | 'pending' | 'paused'
  conversations: number
  orders: number
  responseRate: number
}

const PAGES: PageEntry[] = [
  { id: 'p1', name: 'Mobile City Tunis',  handle: '@mobilecity.tunis',  status: 'connected', conversations: 524, orders: 312, responseRate: 96 },
  { id: 'p2', name: 'Mobile City Sousse', handle: '@mobilecity.sousse', status: 'connected', conversations: 381, orders: 218, responseRate: 92 },
  { id: 'p3', name: 'Mobile City Sfax',   handle: '@mobilecity.sfax',   status: 'connected', conversations: 287, orders: 142, responseRate: 89 },
  { id: 'p4', name: 'Mobile City Bizerte', handle: '@mobilecity.bizerte', status: 'pending',  conversations: 0,   orders: 0,   responseRate: 0  },
]

const STATUS_TONE: Record<PageEntry['status'], 'emerald' | 'amber' | 'rose'> = {
  connected: 'emerald', pending: 'amber', paused: 'rose',
}
const STATUS_LABEL: Record<PageEntry['status'], string> = {
  connected: 'Connectée', pending: 'En attente', paused: 'En pause',
}

export default function PagesPage() {
  const { t } = useI18n()
  const [wizard, setWizard] = useState(false)

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('pages.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('pages.subtitle')}</p>
        </div>
        <Button variant="default" size="sm" onClick={() => setWizard(true)}>
          <Plus size={14} strokeWidth={1.75} />
          Connecter une page
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PAGES.map((p) => (
          <Card key={p.id} className="hover:border-[var(--border-strong)] transition-colors">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex items-center justify-center shrink-0"
                    style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                  >
                    <Facebook size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">{p.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{p.handle}</div>
                  </div>
                </div>
                <Button variant="ghost" size="icon">
                  <MoreHorizontal size={16} strokeWidth={1.75} />
                </Button>
              </div>

              <div className="mt-3">
                <Badge tone={STATUS_TONE[p.status]} dot>{STATUS_LABEL[p.status]}</Badge>
              </div>

              <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-3 gap-3">
                <Stat icon={MessageSquare} label="Conv."  value={p.conversations.toLocaleString('fr-FR').replace(/,/g, ' ')} />
                <Stat icon={ShoppingBag}   label="Cmd."   value={String(p.orders)} />
                <Stat icon={Activity}      label="Resp." value={`${p.responseRate}%`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {wizard && <ConnectWizard onClose={() => setWizard(false)} />}
    </div>
  )
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        <Icon size={10} /> {label}
      </div>
      <div className="text-sm font-semibold text-foreground tabular mt-0.5">{value}</div>
    </div>
  )
}

function ConnectWizard({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(1)
  const steps = [
    { n: 1, label: 'Authentification Meta' },
    { n: 2, label: 'Sélection des pages' },
    { n: 3, label: 'Permissions webhook' },
  ]
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 fade-up" onClick={onClose}>
      <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <CardHeader>
          <CardTitle>Connecter une page Facebook</CardTitle>
          <CardDescription>Suivez les étapes pour connecter votre page au chatbot.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="space-y-2">
            {steps.map((s) => (
              <li
                key={s.n}
                className={cn(
                  'flex items-center gap-3 rounded-lg p-3 border',
                  step === s.n
                    ? 'border-[var(--brand)] bg-[var(--brand-soft)]'
                    : step > s.n
                    ? 'border-[var(--border)] bg-[var(--surface-2)]'
                    : 'border-[var(--border)]',
                )}
              >
                <div
                  className="flex items-center justify-center text-[11px] font-semibold shrink-0"
                  style={{
                    width: 24, height: 24, borderRadius: 999,
                    background: step >= s.n ? 'var(--brand)' : 'var(--surface-2)',
                    color: step >= s.n ? '#fff' : 'var(--text-muted)',
                  }}
                >
                  {step > s.n ? <Check size={12} /> : s.n}
                </div>
                <span className="text-sm text-foreground">{s.label}</span>
              </li>
            ))}
          </ol>
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Annuler</Button>
            {step < 3 ? (
              <Button size="sm" onClick={() => setStep(step + 1)}>Continuer</Button>
            ) : (
              <Button size="sm" onClick={onClose}>Terminer</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
