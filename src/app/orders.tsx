import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import {
  Search, Filter, Download, X, Phone, MapPin, Package, Calendar,
  ShoppingBag, CheckCircle, Truck, Clock,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, safeName, initials, formatDT, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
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
                            <div className="text-xs text-muted-foreground font-mono">{o.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-muted-foreground max-w-[280px] truncate">{o.product ?? '—'}</td>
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
  if (!order) return null
  const cfg = STATUS_CFG[order.status]
  return (
    <>
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 fade-up"
        onClick={onClose}
        style={{ animationDuration: '0.15s' }}
      />
      <aside className="fixed top-0 right-0 bottom-0 w-full sm:w-[440px] z-50 bg-surface border-l border-[var(--border)] shadow-lg flex flex-col fade-up">
        <div className="h-14 px-5 flex items-center justify-between border-b border-[var(--border)]">
          <div>
            <div className="text-sm font-semibold text-foreground font-mono">{order.id}</div>
            <div className="text-[11px] text-muted-foreground">{timeAgo(order.createdAt)}</div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X size={16} strokeWidth={1.75} />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div className="flex items-center justify-between">
            <Badge tone={cfg.tone} dot>{cfg.label}</Badge>
            <span className="text-[22px] font-semibold tabular text-foreground">{formatDT(order.totalAmount)}</span>
          </div>

          <Section title="Client">
            <Row icon={initials(order.customerName)} avatar label={safeName(order.customerName)} sub={order.customerPhone ?? '—'} />
            <DataRow icon={Phone}   label="Téléphone"  value={order.customerPhone ?? '—'} />
            <DataRow icon={MapPin}  label="Gouvernorat" value={order.governorate ?? '—'} />
          </Section>

          <Section title="Produit">
            <DataRow icon={Package} label="Article" value={order.product ?? '—'} />
            <DataRow icon={null}    label="Prix produit"   value={formatDT(order.price)} />
            <DataRow icon={null}    label="Total commande" value={formatDT(order.totalAmount)} bold />
          </Section>

          <Section title="Origine">
            <DataRow icon={null}     label="Page"  value={order.pageName ?? '—'} />
            <DataRow icon={Calendar} label="Créée" value={new Date(order.createdAt).toLocaleString('fr-FR')} />
          </Section>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border)] flex items-center gap-2">
          <Button variant="outline" size="default" className="flex-1">Annuler</Button>
          <Button variant="default" size="default" className="flex-1">Confirmer</Button>
        </div>
      </aside>
    </>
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

function Row({ icon, avatar, label, sub }: { icon: string; avatar?: boolean; label: string; sub?: string }) {
  return (
    <div className="px-3 py-2.5 flex items-center gap-3">
      {avatar && (
        <div
          className="flex items-center justify-center text-[12px] font-semibold text-foreground shrink-0"
          style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--surface-2)' }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground truncate">{label}</div>
        {sub && <div className="text-xs text-muted-foreground truncate">{sub}</div>}
      </div>
    </div>
  )
}

function DataRow({
  icon: Icon, label, value, bold,
}: { icon: any; label: string; value: React.ReactNode; bold?: boolean }) {
  return (
    <div className="px-3 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
        {Icon && <Icon size={13} strokeWidth={1.75} className="shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <div className={cn('text-sm text-foreground text-right tabular truncate', bold && 'font-semibold')}>
        {value}
      </div>
    </div>
  )
}
