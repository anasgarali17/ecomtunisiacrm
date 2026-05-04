import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { AlertTriangle, MessageSquareWarning, Clock, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
import type { Conversation } from '@/types'

type Severity = 'critical' | 'warning' | 'info'

interface Alert {
  id: string
  severity: Severity
  title: string
  reason: string
  conversation: Conversation
  raisedAt: string
}

const SEVERITY_TONE: Record<Severity, 'rose' | 'amber' | 'blue'> = {
  critical: 'rose',
  warning:  'amber',
  info:     'blue',
}

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critique',
  warning:  'À surveiller',
  info:     'Information',
}

function buildAlerts(convs: Conversation[]): Alert[] {
  const out: Alert[] = []
  for (const c of convs) {
    if (c.status === 'escalated') {
      out.push({
        id: `a-${c.id}`,
        severity: 'critical',
        title: 'Intervention humaine requise',
        reason: c.tags.includes('complaint') ? 'Réclamation client détectée' : 'Conversation escaladée par le bot',
        conversation: c,
        raisedAt: c.lastActive,
      })
    } else if (c.tags.includes('price_inquiry')) {
      out.push({
        id: `a-${c.id}`,
        severity: 'warning',
        title: 'Demande de prix sans réponse',
        reason: 'Le client attend une confirmation tarifaire',
        conversation: c,
        raisedAt: c.lastActive,
      })
    } else if (!c.customerName && c.status === 'open') {
      out.push({
        id: `a-${c.id}`,
        severity: 'info',
        title: 'Client non identifié',
        reason: 'Profil incomplet — relancer la collecte',
        conversation: c,
        raisedAt: c.lastActive,
      })
    }
  }
  return out
}

export default function AlertsPage() {
  const { t } = useI18n()
  const { conversations } = useData()
  const [filter, setFilter] = useState<'all' | Severity>('all')
  const alerts = useMemo(() => buildAlerts(conversations), [conversations])
  const visible = useMemo(
    () => (filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter)),
    [alerts, filter],
  )

  const counts = {
    critical: alerts.filter((a) => a.severity === 'critical').length,
    warning:  alerts.filter((a) => a.severity === 'warning').length,
    info:     alerts.filter((a) => a.severity === 'info').length,
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('alerts.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Conversations nécessitant une attention humaine.
        </p>
      </div>

      {/* Counter strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard tone="rose"  icon={AlertTriangle}        label="Critiques"   value={counts.critical} />
        <KpiCard tone="amber" icon={MessageSquareWarning} label="À surveiller" value={counts.warning} />
        <KpiCard tone="blue"  icon={Clock}                label="Information" value={counts.info} />
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-1.5">
        {(['all', 'critical', 'warning', 'info'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={cn(
              'h-8 px-3 rounded-md text-xs font-medium transition-colors',
              filter === k
                ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
            )}
          >
            {k === 'all' ? `Toutes (${alerts.length})` : `${SEVERITY_LABEL[k]} (${counts[k]})`}
          </button>
        ))}
      </div>

      {/* Alert list */}
      <Card>
        <CardHeader>
          <CardTitle>File d'attente</CardTitle>
          <CardDescription>Triées par criticité, plus récentes en premier.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div
                className="mx-auto flex items-center justify-center mb-3"
                style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--surface-2)', color: 'var(--text-muted)' }}
              >
                <AlertTriangle size={20} strokeWidth={1.75} />
              </div>
              <p className="text-sm text-muted-foreground">Aucune alerte. Tout va bien.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {visible.map((a) => (
                <AlertRow key={a.id} alert={a} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function AlertRow({ alert }: { alert: Alert }) {
  const c = alert.conversation
  const tone = SEVERITY_TONE[alert.severity]
  return (
    <li className="px-5 py-4 flex items-start gap-4 hover:bg-[var(--surface-2)] transition-colors">
      {/* Severity bar */}
      <div
        className="self-stretch w-[3px] rounded-full shrink-0"
        style={{ background: `var(--${tone}-fg)` }}
      />

      {/* Avatar */}
      <div
        className="flex items-center justify-center text-[13px] font-semibold text-foreground shrink-0"
        style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
      >
        {initials(c.customerName)}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-foreground">{alert.title}</span>
          <Badge tone={tone}>{SEVERITY_LABEL[alert.severity]}</Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{alert.reason}</p>
        <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground">{safeName(c.customerName)}</span>
          <span>·</span>
          <span>{c.pageName}</span>
          <span>·</span>
          <span>{timeAgo(alert.raisedAt)}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-2 italic truncate">« {c.lastMessage} »</p>
      </div>

      {/* Action */}
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link to="/messenger">
          Ouvrir
          <ArrowRight size={14} strokeWidth={1.75} className="ml-1" />
        </Link>
      </Button>
    </li>
  )
}
