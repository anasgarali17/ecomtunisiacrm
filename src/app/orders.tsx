import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '@/context/i18n-context'
import {
  Search, Filter, Download, X, Phone, MapPin, Package, Calendar, Mail, Home,
  ShoppingBag, CheckCircle, Truck, Clock, Copy, MessageSquare, Hash, Globe,
  StickyNote, ChevronDown, Check, Loader2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, safeName, initials, formatDT, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
import { supabase, hasSupabase } from '@/lib/supabase'
import type { Order, OrderStatus } from '@/types'

const STATUS_CFG: Record<OrderStatus, { label: string; tone: 'emerald' | 'blue' | 'amber' | 'purple' | 'rose' }> = {
  pending:    { label: 'En attente',  tone: 'amber'   },
  confirmed:  { label: 'Confirmée',   tone: 'blue'    },
  processing: { label: 'Traitement',  tone: 'purple'  },
  shipped:    { label: 'Expédiée',    tone: 'blue'    },
  delivered:  { label: 'Livrée',      tone: 'emerald' },
  cancelled:  { label: 'Annulée',     tone: 'rose'    },
}

const STATUS_OPTIONS: Array<'all' | OrderStatus> = [
  'all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled',
]

export default function OrdersPage() {
  const { t } = useI18n()
  const { orders: allOrders } = useData()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | OrderStatus>('all')
  const [page, setPage] = useState<'all' | string>('all')
  const [selected, setSelected] = useState<Order | null>(null)

  const pages = useMemo(
    () => Array.from(new Set(allOrders.map((o) => o.pageName).filter(Boolean) as string[])),
    [allOrders],
  )

  const filtered = useMemo(() => {
    return allOrders.filter((o) => {
      if (status !== 'all' && o.status !== status) return false
      if (page !== 'all' && o.pageName !== page) return false
      if (!query.trim()) return true
      const hay = `${safeName(o.customerName)} ${o.product ?? ''} ${o.id} ${o.customerPhone ?? ''}`.toLowerCase()
      return hay.includes(query.toLowerCase())
    })
  }, [query, status, page, allOrders])

  const totalRev = filtered.reduce((s, o) => s + o.totalAmount, 0)
  const counts = {
    all:       allOrders.length,
    pending:   allOrders.filter((o) => o.status === 'pending').length,
    delivered: allOrders.filter((o) => o.status === 'delivered').length,
    shipped:   allOrders.filter((o) => o.status === 'shipped').length,
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('orders.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('orders.subtitle')}</p>
        </div>
        <Button variant="outline" size="sm">
          <Download size={14} strokeWidth={1.75} />
          Exporter CSV
        </Button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={ShoppingBag}  label="Total"      value={counts.all} />
        <KpiCard tone="amber"   icon={Clock}        label="En attente" value={counts.pending} />
        <KpiCard tone="purple"  icon={Truck}        label="Expédiées"  value={counts.shipped} />
        <KpiCard tone="emerald" icon={CheckCircle}  label="Livrées"    value={counts.delivered} />
      </div>

      {/* Filter bar — 2 rows */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[260px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
              <Input
                placeholder="Rechercher par client, produit, ID, téléphone…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="all">Toutes les pages</option>
              {pages.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <Button variant="outline" size="default">
              <Filter size={14} strokeWidth={1.75} />
              Filtres
            </Button>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={cn(
                  'shrink-0 h-7 px-3 rounded-md text-xs font-medium transition-colors',
                  status === s
                    ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
                )}
              >
                {s === 'all' ? 'Tous les statuts' : STATUS_CFG[s].label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {['Client', 'Produit', 'Total', 'Page', 'Statut', 'Date'].map((h) => (
                  <th
                    key={h}
                    className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-sm text-muted-foreground">
                    Aucune commande ne correspond aux filtres.
                  </td>
                </tr>
              ) : (
                filtered.map((o, i) => {
                  const cfg = STATUS_CFG[o.status]
                  const last = i === filtered.length - 1
                  return (
                    <tr
                      key={o.id}
                      onClick={() => setSelected(o)}
                      className={cn(
                        'cursor-pointer transition-colors hover:bg-[var(--surface-2)]',
                        !last && 'border-b border-[var(--border)]',
                      )}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex items-center justify-center text-[12px] font-semibold shrink-0"
                            style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                          >
                            {initials(o.customerName)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">{safeName(o.customerName)}</div>
                            {(o.customerPhone || o.governorate) && (
                              <div className="text-[11px] text-muted-foreground truncate">
                                {o.customerPhone}
                                {o.customerPhone && o.governorate && ' · '}
                                {o.governorate}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-muted-foreground max-w-[280px] truncate" title={o.product ?? ''}>
                        {o.product ?? '—'}
                        {o.quantity && o.quantity > 1 ? <span className="text-[11px] text-muted-foreground"> × {o.quantity}</span> : null}
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold tabular text-foreground">{formatDT(o.totalAmount)}</td>
                      <td className="px-5 py-4"><Badge tone="neutral">{o.pageName?.split(' ').pop() ?? '—'}</Badge></td>
                      <td className="px-5 py-4"><Badge tone={cfg.tone} dot>{cfg.label}</Badge></td>
                      <td className="px-5 py-4 text-xs text-muted-foreground tabular">
                        {new Date(o.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr className="border-t border-[var(--border)] bg-[var(--surface-2)]">
                  <td colSpan={2} className="px-5 py-3 text-xs text-muted-foreground">
                    {filtered.length} commande{filtered.length > 1 ? 's' : ''}
                  </td>
                  <td colSpan={4} className="px-5 py-3 text-sm font-semibold tabular text-foreground">
                    Total : {formatDT(totalRev)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <OrderDrawer order={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function OrderDrawer({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState<'id' | 'psid' | null>(null)
  const [savingStatus, setSavingStatus] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [localStatus, setLocalStatus] = useState<OrderStatus | null>(null)

  if (!order) return null
  const status = localStatus ?? order.status
  const cfg = STATUS_CFG[status]

  const copy = async (text: string, which: 'id' | 'psid') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(which)
      setTimeout(() => setCopied(null), 1500)
    } catch {/* ignore */}
  }

  const changeStatus = async (next: OrderStatus) => {
    if (next === status) return
    setStatusError(null)
    setLocalStatus(next)
    if (!hasSupabase) return
    setSavingStatus(true)
    const { error } = await supabase!
      .from('customer_orders')
      .update({ confirmation_status: next, status: next })
      .eq('id', order.id)
    setSavingStatus(false)
    if (error) {
      setStatusError(error.message)
      setLocalStatus(status)
    }
  }

  const openConversation = () => {
    if (!order.psid) return
    navigate(`/messenger?psid=${encodeURIComponent(order.psid)}`)
    onClose()
  }

  const fullAddress = [order.address, order.city, order.governorate]
    .filter(Boolean)
    .join(', ')

  const customerLabel = safeName(order.customerName)
  const orderRefShort = `#${order.id.slice(-8).toUpperCase()}`

  return (
    <>
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 fade-up"
        onClick={onClose}
        style={{ animationDuration: '0.15s' }}
      />
      <aside className="fixed top-0 right-0 bottom-0 w-full sm:w-[480px] z-50 bg-surface border-l border-[var(--border)] shadow-lg flex flex-col fade-up">
        <div className="px-5 py-3.5 flex items-start justify-between gap-3 border-b border-[var(--border)]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-sm font-semibold text-foreground tabular">{orderRefShort}</span>
              <button
                onClick={() => copy(order.id, 'id')}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Copier l'ID complet"
                aria-label="Copier l'ID"
              >
                {copied === 'id' ? <Check size={12} /> : <Copy size={12} />}
              </button>
            </div>
            <div className="text-[10px] text-muted-foreground font-mono break-all">{order.id}</div>
            <div className="text-[11px] text-muted-foreground mt-1">Créée {timeAgo(order.createdAt)}</div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X size={16} strokeWidth={1.75} />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <StatusSelect
              value={status}
              busy={savingStatus}
              onChange={(s) => void changeStatus(s)}
            />
            <span className="text-[24px] font-semibold tabular text-foreground">
              {formatDT(order.totalAmount)}
            </span>
          </div>

          {statusError && (
            <div className="text-[11px] px-3 py-2 rounded" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>
              {statusError}
            </div>
          )}

          <Section title="Client">
            <div className="px-3 py-3 flex items-center gap-3">
              <div
                className="flex items-center justify-center text-[13px] font-semibold text-foreground shrink-0"
                style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--surface-2)' }}
              >
                {initials(customerLabel)}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground break-words">{customerLabel}</div>
                {order.psid && (
                  <button
                    onClick={() => copy(order.psid!, 'psid')}
                    className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 font-mono"
                    title="Copier le PSID"
                  >
                    PSID {order.psid.slice(-10)}
                    {copied === 'psid' ? <Check size={10} /> : <Copy size={10} />}
                  </button>
                )}
              </div>
            </div>
            <DataRow icon={Phone} label="Téléphone" value={
              order.customerPhone
                ? <a href={`tel:${order.customerPhone}`} className="hover:underline" style={{ color: 'var(--brand)' }}>{order.customerPhone}</a>
                : '—'
            } />
            <DataRow icon={Mail} label="Email" value={
              order.customerEmail
                ? <a href={`mailto:${order.customerEmail}`} className="hover:underline break-all" style={{ color: 'var(--brand)' }}>{order.customerEmail}</a>
                : '—'
            } />
            <DataRow icon={Home}   label="Adresse"    value={order.address ?? '—'} multiline />
            <DataRow icon={MapPin} label="Ville"      value={order.city ?? '—'} />
            <DataRow icon={Globe}  label="Gouvernorat" value={order.governorate ?? '—'} />
          </Section>

          <Section title="Produit & Paiement">
            <DataRow icon={Package} label="Article(s)" value={order.product ?? '—'} multiline />
            {order.quantity !== null && (
              <DataRow icon={Hash} label="Quantité" value={String(order.quantity)} />
            )}
            <DataRow icon={null} label="Prix unitaire" value={formatDT(order.price)} />
            <DataRow icon={null} label="Sous-total"    value={formatDT(order.subtotal)} />
            <DataRow icon={Truck} label="Livraison"    value={formatDT(order.deliveryFee)} />
            <DataRow icon={null} label="Total"         value={formatDT(order.totalAmount)} bold />
          </Section>

          {order.notes && (
            <Section title="Notes">
              <div className="px-3 py-3 text-sm text-foreground whitespace-pre-wrap break-words">
                <StickyNote size={13} strokeWidth={1.75} className="inline-block mr-1.5 -mt-0.5 text-muted-foreground" />
                {order.notes}
              </div>
            </Section>
          )}

          <Section title="Origine">
            <DataRow icon={Globe}    label="Page Facebook" value={order.pageName ?? '—'} />
            <DataRow icon={Calendar} label="Créée"         value={fmtDateTime(order.createdAt)} />
            {order.updatedAt && order.updatedAt !== order.createdAt && (
              <DataRow icon={Clock} label="Mise à jour" value={fmtDateTime(order.updatedAt)} />
            )}
          </Section>

          {fullAddress && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-center text-xs font-medium px-3 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors"
            >
              <MapPin size={12} strokeWidth={1.75} className="inline-block mr-1.5 -mt-0.5" />
              Voir sur Google Maps
            </a>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[var(--border)] flex items-center gap-2">
          <Button
            variant="outline"
            size="default"
            className="flex-1"
            disabled={!order.psid}
            onClick={openConversation}
            title={order.psid ? 'Voir la conversation Messenger' : 'Aucun PSID lié'}
          >
            <MessageSquare size={14} strokeWidth={1.75} className="mr-1.5" />
            Conversation
          </Button>
          <Button
            variant="default"
            size="default"
            className="flex-1"
            disabled={savingStatus || status === 'confirmed'}
            onClick={() => void changeStatus('confirmed')}
          >
            {savingStatus ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <CheckCircle size={14} strokeWidth={1.75} className="mr-1.5" />}
            Confirmer
          </Button>
        </div>
      </aside>
    </>
  )
}

function fmtDateTime(s: string): string {
  try {
    return new Date(s).toLocaleString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch { return s }
}

function StatusSelect({
  value, onChange, busy,
}: { value: OrderStatus; onChange: (s: OrderStatus) => void; busy?: boolean }) {
  const [open, setOpen] = useState(false)
  const cfg = STATUS_CFG[value]
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => !busy && setOpen((o) => !o)}
        disabled={busy}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold transition-colors hover:opacity-90 disabled:opacity-60"
        style={{
          background: `var(--${cfg.tone}-bg)`,
          color: `var(--${cfg.tone}-fg)`,
          border: '1px solid var(--border)',
        }}
      >
        <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: `var(--${cfg.tone}-fg)` }} />
        {cfg.label}
        {busy ? <Loader2 size={11} className="animate-spin" /> : <ChevronDown size={11} strokeWidth={2} />}
      </button>
      {open && !busy && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute left-0 top-full mt-1 w-44 rounded-lg border shadow-lg overflow-hidden z-20"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {STATUS_OPTIONS.filter((s) => s !== 'all').map((s) => {
              const c = STATUS_CFG[s as OrderStatus]
              const active = s === value
              return (
                <button
                  key={s}
                  onClick={() => { onChange(s as OrderStatus); setOpen(false) }}
                  className="w-full flex items-center justify-between gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                  style={{
                    color: active ? `var(--${c.tone}-fg)` : 'var(--text-secondary)',
                    background: active ? `var(--${c.tone}-bg)` : 'transparent',
                  }}
                >
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: `var(--${c.tone}-fg)` }} />
                    {c.label}
                  </span>
                  {active && <Check size={12} strokeWidth={2.4} />}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold mb-2">{title}</h3>
      <div className="rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
        {children}
      </div>
    </div>
  )
}

function DataRow({
  icon: Icon, label, value, bold, multiline,
}: { icon: any; label: string; value: React.ReactNode; bold?: boolean; multiline?: boolean }) {
  return (
    <div className={cn('px-3 py-2.5 flex gap-3', multiline ? 'flex-col items-start' : 'items-center justify-between')}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
        {Icon && <Icon size={13} strokeWidth={1.75} className="shrink-0" />}
        <span>{label}</span>
      </div>
      <div className={cn(
        'text-sm text-foreground tabular',
        multiline ? 'w-full break-words whitespace-pre-wrap' : 'text-right break-words',
        bold && 'font-semibold',
      )}>
        {value}
      </div>
    </div>
  )
}
