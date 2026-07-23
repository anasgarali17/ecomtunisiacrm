import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Search, Phone, MapPin, ShoppingBag, TrendingUp, Users as UsersIcon, Crown, Facebook, Package } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { cn, safeName, initials, formatDT, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
import type { Order } from '@/types'

type Segment = 'all' | 'vip' | 'recurring' | 'new'
type Kind = Exclude<Segment, 'all'>

interface CustomerRow {
  key: string
  name: string
  phone: string | null
  governorate: string | null
  pageName: string | null
  ordersCount: number
  totalSpent: number
  products: { name: string; count: number }[]
  lastOrderAt: string
  segment: Kind
}

// VIP = repeat buyer. A customer is VIP when they've placed ≥3 orders, spent ≥150 DT,
// or bought the SAME product ≥3 times. Recurring = ≥2 orders / same product ≥2 times.
function segmentOf(ordersCount: number, totalSpent: number, maxProduct: number): Kind {
  if (ordersCount >= 3 || totalSpent >= 150 || maxProduct >= 3) return 'vip'
  if (ordersCount >= 2 || maxProduct >= 2) return 'recurring'
  return 'new'
}

function splitProducts(product: string | null): string[] {
  if (!product) return []
  return product.split(',').map((p) => p.trim()).filter(Boolean)
}

function buildCustomers(orders: Order[]): CustomerRow[] {
  const map = new Map<string, CustomerRow>()
  const prodMap = new Map<string, Map<string, number>>()
  for (const o of orders) {
    const key = o.psid || safeName(o.customerName)
    let row = map.get(key)
    if (!row) {
      row = {
        key, name: safeName(o.customerName), phone: o.customerPhone, governorate: o.governorate,
        pageName: o.pageName, ordersCount: 0, totalSpent: 0, products: [], lastOrderAt: o.createdAt, segment: 'new',
      }
      map.set(key, row)
      prodMap.set(key, new Map())
    }
    row.ordersCount += 1
    row.totalSpent += o.totalAmount
    if (!row.phone && o.customerPhone) row.phone = o.customerPhone
    if (!row.governorate && o.governorate) row.governorate = o.governorate
    if (new Date(o.createdAt) > new Date(row.lastOrderAt)) row.lastOrderAt = o.createdAt
    const pm = prodMap.get(key)!
    for (const p of splitProducts(o.product)) pm.set(p, (pm.get(p) ?? 0) + 1)
  }

  const rows = [...map.values()].map((row) => {
    const pm = prodMap.get(row.key)!
    const products = [...pm.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
    const maxProduct = products.reduce((m, p) => Math.max(m, p.count), 0)
    row.products = products
    row.segment = segmentOf(row.ordersCount, row.totalSpent, maxProduct)
    return row
  })
  return rows.sort((a, b) => b.totalSpent - a.totalSpent)
}

const SEGMENT_LABEL: Record<Kind, { label: string; tone: 'purple' | 'blue' | 'emerald' }> = {
  vip:       { label: 'VIP',       tone: 'purple'  },
  recurring: { label: 'Récurrent', tone: 'blue'    },
  new:       { label: 'Nouveau',   tone: 'emerald' },
}

const DATE_RANGES: Record<string, number> = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, '90d': 90 * 864e5 }
const DATE_LABELS: Record<string, string> = { all: 'Toute période', '24h': "Aujourd'hui", '7d': '7 jours', '30d': '30 jours', '90d': '90 jours' }

export default function CustomersPage() {
  const { t } = useI18n()
  const { orders } = useData()
  const [query, setQuery] = useState('')
  const [seg, setSeg] = useState<Segment>('all')
  const [pageF, setPageF] = useState<string>('all')
  const [productF, setProductF] = useState<string>('all')
  const [zoneF, setZoneF] = useState<string>('all')
  const [dateF, setDateF] = useState<string>('all')
  const [sort, setSort] = useState<'spent' | 'orders' | 'recent'>('spent')

  // Options from the full order set so dropdowns always list everything.
  const pageOptions = useMemo(() => Array.from(new Set(orders.map((o) => o.pageName).filter(Boolean) as string[])).sort(), [orders])
  const productOptions = useMemo(() => {
    const set = new Set<string>()
    for (const o of orders) for (const p of (o.product ?? '').split(',').map((s) => s.trim()).filter(Boolean)) set.add(p)
    return [...set].sort()
  }, [orders])
  const zoneOptions = useMemo(() => Array.from(new Set(orders.map((o) => o.governorate).filter(Boolean) as string[])).sort(), [orders])

  // Filter ORDERS first (same semantics as Commande), then aggregate — so the
  // Clients view matches whatever slice of orders is selected.
  const scopedOrders = useMemo(() => orders.filter((o) => {
    if (pageF !== 'all' && o.pageName !== pageF) return false
    if (productF !== 'all' && !(o.product ?? '').toLowerCase().includes(productF.toLowerCase())) return false
    if (zoneF !== 'all' && o.governorate !== zoneF) return false
    if (dateF !== 'all') {
      const cutoff = Date.now() - DATE_RANGES[dateF]
      if (new Date(o.createdAt).getTime() < cutoff) return false
    }
    return true
  }), [orders, pageF, productF, zoneF, dateF])

  const customers = useMemo(() => buildCustomers(scopedOrders), [scopedOrders])

  const filtered = useMemo(() => {
    let list = customers
    if (seg !== 'all') list = list.filter((c) => c.segment === seg)
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((c) => `${c.name} ${c.phone ?? ''} ${c.governorate ?? ''} ${c.products.map((p) => p.name).join(' ')}`.toLowerCase().includes(q))
    }
    const sorted = [...list]
    if (sort === 'spent')  sorted.sort((a, b) => b.totalSpent - a.totalSpent)
    if (sort === 'orders') sorted.sort((a, b) => b.ordersCount - a.ordersCount)
    if (sort === 'recent') sorted.sort((a, b) => +new Date(b.lastOrderAt) - +new Date(a.lastOrderAt))
    return sorted
  }, [customers, seg, query, sort])

  const totalRevenue = customers.reduce((s, c) => s + c.totalSpent, 0)
  const counts = {
    total: customers.length,
    vip:   customers.filter((c) => c.segment === 'vip').length,
    rec:   customers.filter((c) => c.segment === 'recurring').length,
  }
  const avg = customers.length ? totalRevenue / customers.length : 0

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('customers.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t('customers.subtitle')}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={UsersIcon}   label="Clients"      value={counts.total} />
        <KpiCard tone="purple"  icon={Crown}       label="VIP"          value={counts.vip} />
        <KpiCard tone="emerald" icon={ShoppingBag} label="Récurrents"   value={counts.rec} />
        <KpiCard tone="amber"   icon={TrendingUp}  label="Panier moyen" value={formatDT(avg)} />
      </div>

      {/* Toolbar */}
      <Card>
        <CardContent className="p-4 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
            <Input
              placeholder="Rechercher un client, téléphone, ville, produit…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={pageF}
            onChange={(e) => setPageF(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="all">Toutes les pages</option>
            {pageOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select
            value={productF}
            onChange={(e) => setProductF(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="all">Tous les produits</option>
            {productOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select
            value={zoneF}
            onChange={(e) => setZoneF(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="all">Toutes les zones</option>
            {zoneOptions.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          <select
            value={dateF}
            onChange={(e) => setDateF(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
          >
            {(['all', '24h', '7d', '30d', '90d'] as const).map((k) => <option key={k} value={k}>{DATE_LABELS[k]}</option>)}
          </select>
          <div className="flex items-center gap-1.5">
            {(['all', 'vip', 'recurring', 'new'] as Segment[]).map((s) => (
              <button
                key={s}
                onClick={() => setSeg(s)}
                className={cn(
                  'h-8 px-3 rounded-md text-xs font-medium transition-colors',
                  seg === s ? 'bg-[var(--brand-soft)] text-[var(--brand)]' : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
                )}
              >
                {s === 'all' ? 'Tous' : SEGMENT_LABEL[s as Kind].label}
              </button>
            ))}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="spent">Tri : dépenses</option>
            <option value="orders">Tri : commandes</option>
            <option value="recent">Tri : récents</option>
          </select>
        </CardContent>
      </Card>

      {/* Grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-sm text-muted-foreground">Aucun client ne correspond aux critères.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const s = SEGMENT_LABEL[c.segment]
            return (
              <Card key={c.key} className={cn('transition-colors', c.segment === 'vip' && 'border-[color-mix(in_srgb,var(--purple-fg)_35%,var(--border))]')}>
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="relative flex items-center justify-center text-sm font-semibold text-foreground shrink-0"
                      style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--surface-2)' }}
                    >
                      {initials(c.name)}
                      {c.segment === 'vip' && (
                        <span className="absolute -top-1 -right-1 flex items-center justify-center" style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--purple-fg)', color: '#fff' }}>
                          <Crown size={10} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold text-foreground truncate block">{c.name}</span>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {c.pageName && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Facebook size={10} strokeWidth={2} className="text-[var(--blue-fg)]" />
                            {c.pageName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2"><Phone size={12} /> {c.phone ?? '—'}</div>
                    <div className="flex items-center gap-2"><MapPin size={12} /> {c.governorate ?? '—'}</div>
                  </div>

                  {/* Product purchase frequency */}
                  {c.products.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {c.products.map((p) => (
                        <span
                          key={p.name}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                          style={{ background: 'var(--surface-2)', color: 'var(--text-secondary)' }}
                          title={`${p.name} — acheté ${p.count} fois`}
                        >
                          <Package size={10} strokeWidth={2} />
                          {p.name}
                          {p.count > 1 && <span className="font-bold" style={{ color: 'var(--brand)' }}>×{p.count}</span>}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-3 gap-2">
                    <Stat label="Commandes" value={String(c.ordersCount)} />
                    <Stat label="Dépensé"   value={formatDT(c.totalSpent)} />
                    <Stat label="Dernière"  value={timeAgo(c.lastOrderAt)} />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xs font-semibold text-foreground tabular truncate mt-0.5">{value}</div>
    </div>
  )
}
