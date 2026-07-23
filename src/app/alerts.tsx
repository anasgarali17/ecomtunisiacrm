import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import {
  AlertTriangle, MessageSquareWarning, Clock, ArrowRight, Check, UserCheck,
  ShieldAlert, RotateCcw, AlertOctagon, Frown, XCircle, HelpCircle, UserX,
  LayoutGrid, Table2, ChevronDown, Facebook, RotateCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
import { supabase, hasSupabase } from '@/lib/supabase'
import { resolveMissingNames, isMissingName } from '@/lib/name-resolver'
import type { Conversation, Message } from '@/types'

type Severity = 'critical' | 'warning' | 'info'
type Tone = 'rose' | 'amber' | 'blue'

// Escalation reason categories — mirror the Edge Function's classifyEscalation()
// in supabase/functions/_shared/chatbot-engine.ts, plus two CRM-only alert kinds.
type Category =
  | 'abuse' | 'refund' | 'fraud' | 'dissatisfaction' | 'cancellation'
  | 'human_request' | 'out_of_scope' | 'escalated_other'
  | 'human_handling' | 'unidentified'

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critique', warning: 'À surveiller', info: 'Information',
}

const REASON_META: Record<Category, { label: string; hint: string; severity: Severity; tone: Tone; icon: any }> = {
  abuse:           { label: 'Insulte / abus',       hint: 'Propos injurieux détectés',                 severity: 'critical', tone: 'rose',  icon: ShieldAlert },
  refund:          { label: 'Remboursement',        hint: 'Le client réclame un remboursement',        severity: 'critical', tone: 'rose',  icon: RotateCcw },
  fraud:           { label: 'Fraude / arnaque',     hint: "Accusation de fraude ou d'arnaque",         severity: 'critical', tone: 'rose',  icon: AlertOctagon },
  dissatisfaction: { label: 'Insatisfaction',       hint: 'Produit ou service jugé insatisfaisant',    severity: 'warning',  tone: 'amber', icon: Frown },
  cancellation:    { label: 'Annulation',           hint: 'Annulation après confirmation',             severity: 'warning',  tone: 'amber', icon: XCircle },
  human_request:   { label: "Demande d'agent",      hint: 'Le client demande un humain',               severity: 'warning',  tone: 'amber', icon: UserCheck },
  out_of_scope:    { label: 'Hors périmètre',       hint: 'Paiement, B2B, facture, suivi ou remise',   severity: 'info',     tone: 'blue',  icon: HelpCircle },
  escalated_other: { label: 'Escaladée',            hint: 'Conversation escaladée par le bot',         severity: 'critical', tone: 'rose',  icon: AlertTriangle },
  human_handling:  { label: 'Prise en charge',      hint: 'Vous gérez cette conversation',             severity: 'warning',  tone: 'amber', icon: UserCheck },
  unidentified:    { label: 'Client non identifié', hint: 'Profil incomplet — relancer la collecte',   severity: 'info',     tone: 'blue',  icon: UserX },
}

const CATEGORY_ORDER: Category[] = [
  'abuse', 'refund', 'fraud', 'dissatisfaction', 'cancellation',
  'human_request', 'out_of_scope', 'escalated_other', 'human_handling', 'unidentified',
]

const TIME_RANGES: Record<string, number> = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5 }
const TIME_LABELS: Record<string, string> = { all: 'Toute période', '24h': 'Dernières 24h', '7d': '7 derniers jours', '30d': '30 derniers jours' }

interface Alert {
  id: string
  category: Category
  severity: Severity
  conversation: Conversation
  raisedAt: string
}

// Mirrors chatbot-engine.ts classifyEscalation keyword lists (latin Derja).
function classifyReason(text: string): Category {
  const s = (text || '').toLowerCase()
  const has = (arr: string[]) => arr.some((w) => s.includes(w))
  if (has(['nik', 'nmnayek', 'manyouk', 'miboun', 'zeb', 'zbz', 'daldoul', 'tabbon', 'kosom', '9a7ba', 'k7ba', 'kahba', 'halouf', '3asba', 'bhim', 'kelb', '7mar', 'hmar', '5ra', 'khra', 'fa9es', 'bouhouli', 'fuck', 'putain', 'salope', 'connard', 'merde', 'bitch', 'shit', 'barra', 'skout', 'ekhras', '5rass'])) return 'abuse'
  if (has(['flousi', 'floussi', 'rembours', 'refund', 'nrjja3', 'nrod', 'money back'])) return 'refund'
  if (has(['8achit', 'ghach', 'arnaq', 'scam', 'kdheb', 'kdhb', 'sara9', 'sra9'])) return 'fraud'
  if (has(['ma3jb', 'ma3jeb', 'e3jebnich', 'khayeb', 'khayba', 'déçu', 'decu', 'ma5ib', 'ekhib', 'makhdemch', 'ma5demch', 'mabsout', 'menich razi', 'mkasser', 'tkasret'])) return 'dissatisfaction'
  if (has(['batalt', 'battalt', 'btalt', 'annul', 'ma3adch', 'man7ebech', 'ne7i', 'nbattal', 'nbattel', 'baddalt', 'ye5lass', 'yekhlas', 'cancel'])) return 'cancellation'
  if (has(['nahki m3a', 'chkhass', 'insen', 'robot', 'human', 'agent', 'responsable', 'mas2oul', 'manager', 'patron'])) return 'human_request'
  return 'out_of_scope'
}

// The message that triggered escalation = last customer message before the
// HUMAN_SUPPORT_REQUIRED marker (or the last customer message overall).
function findTrigger(msgs: Message[] | undefined): string | null {
  if (!msgs?.length) return null
  const markerIdx = msgs.findIndex((m) => /HUMAN_SUPPORT_REQUIRED/i.test(m.text))
  const scope = markerIdx >= 0 ? msgs.slice(0, markerIdx) : msgs
  const lastCustomer = [...scope].reverse().find((m) => m.from === 'customer')
  return lastCustomer?.text ?? null
}

function buildAlerts(convs: Conversation[], messagesByConv: Record<string, Message[]>): Alert[] {
  const out: Alert[] = []
  for (const c of convs) {
    let category: Category | null = null
    if (c.status === 'escalated') {
      const trigger = findTrigger(messagesByConv[c.id])
      category = trigger ? classifyReason(trigger) : 'escalated_other'
    } else if (c.status === 'human') {
      category = 'human_handling'
    } else if (!c.customerName && c.status === 'open') {
      category = 'unidentified'
    }
    if (!category) continue
    out.push({ id: `a-${c.id}`, category, severity: REASON_META[category].severity, conversation: c, raisedAt: c.lastActive })
  }
  const rank: Record<Severity, number> = { critical: 0, warning: 1, info: 2 }
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || b.raisedAt.localeCompare(a.raisedAt))
}

async function resolveConversation(psid: string): Promise<string | null> {
  if (!hasSupabase) return 'Supabase non configuré'
  const results = await Promise.all([
    supabase!.from('escalated_psids').delete().eq('psid', psid),
    supabase!.from('ai_conversations').delete().eq('psid', psid),
    supabase!.from('order_extractions').delete().eq('psid', psid),
  ])
  const firstErr = results.find((r) => r.error)?.error
  return firstErr?.message ?? null
}

function useResolve(c: Conversation) {
  const [resolving, setResolving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const resolve = async () => {
    if (resolving) return
    const ok = window.confirm(
      `Résoudre et supprimer la conversation avec ${safeName(c.customerName)} ?\n\n` +
      `Suppression de: ai_conversations · escalated_psids · order_extractions.\nCette action est irréversible.`,
    )
    if (!ok) return
    setResolving(true); setError(null)
    const err = await resolveConversation(c.psid)
    setResolving(false)
    if (err) setError(err)
  }
  return { resolving, error, resolve }
}

export default function AlertsPage() {
  const { t } = useI18n()
  const { conversations, messages, refresh } = useData()

  const [pageF, setPageF] = useState<string>('all')
  const [catF, setCatF] = useState<string>('all')
  const [timeF, setTimeF] = useState<string>('all')
  const [view, setView] = useState<'cards' | 'table'>(() => {
    try { return (localStorage.getItem('vario-alerts-view') as 'cards' | 'table') || 'cards' } catch { return 'cards' }
  })
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncStatus, setSyncStatus] = useState<string | null>(null)

  useEffect(() => { try { localStorage.setItem('vario-alerts-view', view) } catch {} }, [view])

  const alerts = useMemo(() => buildAlerts(conversations, messages), [conversations, messages])

  const pageOptions = useMemo(() => {
    const m = new Map<string, string>()
    for (const a of alerts) {
      const pid = a.conversation.pageId
      if (pid) m.set(pid, a.conversation.pageName ?? `Page ${pid.slice(-6)}`)
    }
    return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [alerts])

  const catCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const a of alerts) m[a.category] = (m[a.category] ?? 0) + 1
    return m
  }, [alerts])

  const visible = useMemo(() => alerts.filter((a) => {
    if (pageF !== 'all' && a.conversation.pageId !== pageF) return false
    if (catF !== 'all' && a.category !== catF) return false
    if (timeF !== 'all') {
      const cutoff = Date.now() - TIME_RANGES[timeF]
      if (new Date(a.raisedAt).getTime() < cutoff) return false
    }
    return true
  }), [alerts, pageF, catF, timeF])

  const counts = {
    critical: alerts.filter((a) => a.severity === 'critical').length,
    warning: alerts.filter((a) => a.severity === 'warning').length,
    info: alerts.filter((a) => a.severity === 'info').length,
  }

  const filtersActive = pageF !== 'all' || catF !== 'all' || timeF !== 'all'
  const unresolvedCount = useMemo(
    () => conversations.filter((c) => isMissingName(c.customerName)).length,
    [conversations],
  )

  const onSyncNames = async () => {
    if (syncBusy) return
    setSyncBusy(true); setSyncStatus(null)
    const r = await resolveMissingNames()
    setSyncBusy(false)
    if (!r.ok) { setSyncStatus(r.error ?? 'Échec de la synchronisation'); return }
    const parts: string[] = []
    if (r.resolved > 0) parts.push(`${r.resolved} nom(s) résolu(s)`)
    if (r.failed > 0) parts.push(`${r.failed} échec(s)`)
    if (r.skipped_no_token > 0) parts.push(`${r.skipped_no_token} sans token`)
    setSyncStatus(parts.length ? parts.join(' · ') : 'Aucun nom à résoudre')
    refresh()
  }

  useEffect(() => {
    if (!syncStatus) return
    const id = setTimeout(() => setSyncStatus(null), 6000)
    return () => clearTimeout(id)
  }, [syncStatus])

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('alerts.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">Conversations nécessitant une attention humaine.</p>
        </div>
        <button
          type="button"
          onClick={() => void onSyncNames()}
          disabled={syncBusy}
          title={unresolvedCount > 0 ? `${unresolvedCount} nom(s) à résoudre via Graph API` : 'Resynchroniser les noms depuis Facebook'}
          className={cn(
            'shrink-0 inline-flex items-center gap-2 h-9 px-3 rounded-md text-xs font-medium transition-colors border',
            unresolvedCount > 0
              ? 'border-[var(--brand)] text-[var(--brand)] bg-[var(--brand-soft)] hover:bg-[var(--brand)] hover:text-white'
              : 'border-[var(--border)] text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
            syncBusy && 'opacity-60 cursor-progress',
          )}
        >
          <UserCheck size={14} strokeWidth={1.75} className={syncBusy ? 'animate-pulse' : ''} />
          {syncBusy ? 'Synchronisation…' : unresolvedCount > 0 ? `Synchroniser ${unresolvedCount} nom${unresolvedCount > 1 ? 's' : ''}` : 'Synchroniser les noms'}
        </button>
      </div>

      {syncStatus && (
        <div className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--emerald-bg)', color: 'var(--emerald-fg)' }}>
          {syncStatus}
        </div>
      )}

      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard tone="rose"  icon={AlertTriangle}        label="Critiques"   value={counts.critical} />
        <KpiCard tone="amber" icon={MessageSquareWarning} label="À surveiller" value={counts.warning} />
        <KpiCard tone="blue"  icon={Clock}                label="Information" value={counts.info} />
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect value={pageF} onChange={setPageF} icon={Facebook}>
          <option value="all">Toutes les pages</option>
          {pageOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </FilterSelect>

        <FilterSelect value={catF} onChange={setCatF}>
          <option value="all">Toutes les catégories ({alerts.length})</option>
          {CATEGORY_ORDER.filter((c) => catCounts[c]).map((c) => (
            <option key={c} value={c}>{REASON_META[c].label} ({catCounts[c]})</option>
          ))}
        </FilterSelect>

        <FilterSelect value={timeF} onChange={setTimeF} icon={Clock}>
          {(['all', '24h', '7d', '30d'] as const).map((k) => <option key={k} value={k}>{TIME_LABELS[k]}</option>)}
        </FilterSelect>

        {filtersActive && (
          <button
            type="button"
            onClick={() => { setPageF('all'); setCatF('all'); setTimeF('all') }}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)] transition-colors"
          >
            <RotateCw size={13} strokeWidth={1.75} /> Réinitialiser
          </button>
        )}

        {/* View toggle */}
        <div className="ml-auto inline-flex items-center rounded-md border border-[var(--border)] p-0.5 bg-[var(--surface-2)]">
          {([['cards', 'Cartes', LayoutGrid], ['table', 'Tableau', Table2]] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={cn(
                'inline-flex items-center gap-1.5 h-8 px-2.5 rounded text-xs font-medium transition-colors',
                view === key ? 'bg-surface shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon size={14} strokeWidth={1.75} /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>File d'attente</CardTitle>
            <CardDescription>Triées par criticité, plus récentes en premier.</CardDescription>
          </div>
          <Badge tone="neutral">{visible.length} / {alerts.length}</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex items-center justify-center mb-3" style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                <AlertTriangle size={20} strokeWidth={1.75} />
              </div>
              <p className="text-sm text-muted-foreground">
                {alerts.length === 0 ? 'Aucune alerte. Tout va bien.' : 'Aucune alerte ne correspond à ces filtres.'}
              </p>
            </div>
          ) : view === 'cards' ? (
            <ul className="divide-y divide-[var(--border)]">
              {visible.map((a) => <AlertCard key={a.id} alert={a} />)}
            </ul>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow style={{ background: 'var(--surface-2)' }}>
                    <TableHead className="normal-case">Motif</TableHead>
                    <TableHead className="normal-case">Sévérité</TableHead>
                    <TableHead className="normal-case">Client</TableHead>
                    <TableHead className="normal-case">Page</TableHead>
                    <TableHead className="normal-case">Dernier message</TableHead>
                    <TableHead className="normal-case whitespace-nowrap">Quand</TableHead>
                    <TableHead className="w-[110px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((a) => <AlertTableRow key={a.id} alert={a} />)}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function FilterSelect({ value, onChange, children, icon: Icon }: { value: string; onChange: (v: string) => void; children: React.ReactNode; icon?: any }) {
  return (
    <div className="relative">
      {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={14} strokeWidth={1.75} />}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'appearance-none h-9 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-sm text-foreground hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] focus:ring-offset-0',
          Icon ? 'pl-9 pr-8' : 'pl-3 pr-8',
        )}
      >
        {children}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={14} strokeWidth={1.75} />
    </div>
  )
}

function AlertCard({ alert }: { alert: Alert }) {
  const c = alert.conversation
  const meta = REASON_META[alert.category]
  const Icon = meta.icon
  const { resolving, error, resolve } = useResolve(c)
  const canResolve = c.status === 'escalated' || c.status === 'human'

  return (
    <li className="px-5 py-4 flex items-start gap-4 hover:bg-[var(--surface-2)] transition-colors">
      <div className="self-stretch w-[3px] rounded-full shrink-0" style={{ background: `var(--${meta.tone}-fg)` }} />
      <div
        className="flex items-center justify-center shrink-0"
        style={{ width: 36, height: 36, borderRadius: 10, background: `var(--${meta.tone}-bg)`, color: `var(--${meta.tone}-fg)` }}
      >
        <Icon size={16} strokeWidth={2} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-foreground">{meta.label}</span>
          <Badge tone={meta.tone}>{SEVERITY_LABEL[alert.severity]}</Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{meta.hint}</p>
        <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center text-[10px] font-semibold text-foreground" style={{ width: 20, height: 20, borderRadius: 999, background: 'var(--surface-2)' }}>{initials(c.customerName)}</span>
            <span className="font-medium text-foreground">{safeName(c.customerName)}</span>
          </span>
          <span>·</span><span>{c.pageName}</span>
          <span>·</span><span>{timeAgo(alert.raisedAt)}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-2 italic truncate">« {c.lastMessage} »</p>
        {error && <p className="text-xs mt-2" style={{ color: 'var(--danger)' }}>{error}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {canResolve && (
          <Button type="button" variant="outline" size="sm" onClick={resolve} disabled={resolving} title="Marquer comme résolu">
            <Check size={14} strokeWidth={1.75} className="mr-1" />{resolving ? 'En cours…' : 'Résoudre'}
          </Button>
        )}
        <Button asChild variant="outline" size="sm">
          <Link to="/messenger">Ouvrir<ArrowRight size={14} strokeWidth={1.75} className="ml-1" /></Link>
        </Button>
      </div>
    </li>
  )
}

function AlertTableRow({ alert }: { alert: Alert }) {
  const c = alert.conversation
  const meta = REASON_META[alert.category]
  const Icon = meta.icon
  const { resolving, error, resolve } = useResolve(c)
  const canResolve = c.status === 'escalated' || c.status === 'human'

  return (
    <TableRow className="hover:bg-[var(--surface-2)] transition-colors">
      <TableCell className="py-3">
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center justify-center shrink-0" style={{ width: 26, height: 26, borderRadius: 8, background: `var(--${meta.tone}-bg)`, color: `var(--${meta.tone}-fg)` }}>
            <Icon size={13} strokeWidth={2} />
          </span>
          <span className="text-[13px] font-medium text-foreground whitespace-nowrap">{meta.label}</span>
        </span>
      </TableCell>
      <TableCell className="py-3"><Badge tone={meta.tone}>{SEVERITY_LABEL[alert.severity]}</Badge></TableCell>
      <TableCell className="py-3 text-[13px] text-foreground whitespace-nowrap">{safeName(c.customerName)}</TableCell>
      <TableCell className="py-3 text-[12px] text-muted-foreground whitespace-nowrap">{c.pageName}</TableCell>
      <TableCell className="py-3 max-w-[280px]">
        <span className="block text-[12px] text-muted-foreground italic line-clamp-1" title={c.lastMessage}>« {c.lastMessage} »</span>
        {error && <span className="text-[11px]" style={{ color: 'var(--danger)' }}>{error}</span>}
      </TableCell>
      <TableCell className="py-3 text-[12px] text-muted-foreground whitespace-nowrap">{timeAgo(alert.raisedAt)}</TableCell>
      <TableCell className="py-3">
        <div className="flex items-center gap-1.5 justify-end">
          {canResolve && (
            <Button type="button" variant="outline" size="sm" onClick={resolve} disabled={resolving} title="Résoudre" aria-label="Résoudre">
              <Check size={13} strokeWidth={1.75} />
            </Button>
          )}
          <Button asChild variant="outline" size="sm" title="Ouvrir dans Messenger" aria-label="Ouvrir">
            <Link to="/messenger"><ArrowRight size={13} strokeWidth={1.75} /></Link>
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
