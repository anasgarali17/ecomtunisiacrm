import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Search, Phone, MapPin, ShoppingBag, TrendingUp, Users as UsersIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { cn, safeName, initials, formatDT, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'

type Segment = 'all' | 'vip' | 'recurring' | 'new'

interface CustomerRow {
  name: string
  phone: string | null
  governorate: string | null
  ordersCount: number
  totalSpent: number
  lastOrderAt: string
  segment: Exclude<Segment, 'all'>
}

function buildCustomers(orders: import('@/types').Order[]): CustomerRow[] {
  const map = new Map<string, CustomerRow>()
  for (const o of orders) {
    const name = safeName(o.customerName)
    const existing = map.get(name)
    if (existing) {
      existing.ordersCount += 1
      existing.totalSpent += o.totalAmount
      if (new Date(o.createdAt) > new Date(existing.lastOrderAt)) existing.lastOrderAt = o.createdAt
    } else {
      map.set(name, {
        name,
        phone: o.customerPhone,
        governorate: o.governorate,
        ordersCount: 1,
        totalSpent: o.totalAmount,
        lastOrderAt: o.createdAt,
        segment: 'new',
      })
    }
  }
  for (const c of map.values()) {
    if (c.totalSpent >= 80) c.segment = 'vip'
    else if (c.ordersCount >= 2) c.segment = 'recurring'
    else c.segment = 'new'
  }
  return [...map.values()].sort((a, b) => b.totalSpent - a.totalSpent)
}

const SEGMENT_LABEL: Record<Exclude<Segment, 'all'>, { label: string; tone: 'purple' | 'blue' | 'emerald' }> = {
  vip:        { label: 'VIP',       tone: 'purple'  },
  recurring:  { label: 'Récurrent', tone: 'blue'    },
  new:        { label: 'Nouveau',   tone: 'emerald' },
}

export default function CustomersPage() {
  const { t } = useI18n()
  const { orders } = useData()
  const customers = useMemo(() => buildCustomers(orders), [orders])
  const [query, setQuery] = useState('')
  const [seg, setSeg] = useState<Segment>('all')
  const [sort, setSort] = useState<'spent' | 'orders' | 'recent'>('spent')

  const filtered = useMemo(() => {
    let list = customers
    if (seg !== 'all') list = list.filter((c) => c.segment === seg)
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((c) =>
        `${c.name} ${c.phone ?? ''} ${c.governorate ?? ''}`.toLowerCase().includes(q),
      )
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
        <KpiCard tone="purple"  icon={TrendingUp}  label="VIP"          value={counts.vip} />
        <KpiCard tone="emerald" icon={ShoppingBag} label="Récurrents"   value={counts.rec} />
        <KpiCard tone="amber"   icon={TrendingUp}  label="Panier moyen" value={formatDT(avg)} />
      </div>

      {/* Toolbar */}
      <Card>
        <CardContent className="p-4 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
            <Input
              placeholder="Rechercher un client, téléphone, ville…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'vip', 'recurring', 'new'] as Segment[]).map((s) => (
              <button
                key={s}
                onClick={() => setSeg(s)}
                className={cn(
                  'h-8 px-3 rounded-md text-xs font-medium transition-colors',
                  seg === s
                    ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
                )}
              >
                {s === 'all' ? 'Tous' : SEGMENT_LABEL[s].label}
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
            const seg = SEGMENT_LABEL[c.segment]
            return (
              <Card key={c.name} className="hover:border-[var(--border-strong)] transition-colors cursor-pointer">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex items-center justify-center text-sm font-semibold text-foreground shrink-0"
                      style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--surface-2)' }}
                    >
                      {initials(c.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground truncate">{c.name}</span>
                      </div>
                      <Badge tone={seg.tone} className="mt-1">{seg.label}</Badge>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2"><Phone size={12} /> {c.phone ?? '—'}</div>
                    <div className="flex items-center gap-2"><MapPin size={12} /> {c.governorate ?? '—'}</div>
                  </div>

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
