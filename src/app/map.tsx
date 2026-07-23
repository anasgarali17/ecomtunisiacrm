import { useMemo, useState, useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip as LTooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Package, DollarSign, TrendingUp, Phone, ShoppingBag, Target, Clock } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn, formatDT, safeName, timeAgo } from '@/lib/utils'
import { governorates } from '@/data/governorates'
import { useData } from '@/context/data-context'
import { useI18n } from '@/context/i18n-context'
import { KpiCard } from '@/components/ui/kpi-card'
import type { Order, OrderStatus } from '@/types'

interface GovStats {
  code: string
  name: string
  region: string
  lat: number
  lng: number
  // funnel
  total: number
  pending: number
  confirmed: number
  processing: number
  shipped: number
  delivered: number
  cancelled: number
  // derived
  won: number              // confirmed + processing + shipped + delivered
  active: number           // pending
  lost: number             // cancelled
  conversionRate: number   // won / total
  revenue: number          // sum of won totalAmount
  aov: number              // revenue / won
  uniquePhones: number
  topProduct: string | null
  recent: Order[]
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending:          'Nouvelle',
  confirmed:        'Confirmée',
  processing:       'En traitement',
  shipped:          'Expédiée',
  out_for_delivery: 'En livraison',
  delivered:        'Livrée',
  paid:             'Payée',
  returned:         'Retournée',
  cancelled:        'Annulée',
}

const STATUS_TONES: Record<OrderStatus, 'amber' | 'blue' | 'purple' | 'emerald' | 'rose'> = {
  pending:          'amber',
  confirmed:        'blue',
  processing:       'purple',
  shipped:          'blue',
  out_for_delivery: 'purple',
  delivered:        'emerald',
  paid:             'emerald',
  returned:         'rose',
  cancelled:        'rose',
}

const WON_STATUSES = new Set<OrderStatus>(['confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'paid'])

function buildStats(orders: Order[]): GovStats[] {
  return governorates.map((g) => {
    const inGov = orders.filter((o) => o.governorate === g.name)

    const counts: Record<OrderStatus, number> = {
      pending: 0, confirmed: 0, processing: 0, shipped: 0, out_for_delivery: 0,
      delivered: 0, paid: 0, returned: 0, cancelled: 0,
    }
    let revenue = 0
    const phones = new Set<string>()
    const productHits = new Map<string, number>()
    for (const o of inGov) {
      counts[o.status] = (counts[o.status] ?? 0) + 1
      if (WON_STATUSES.has(o.status)) revenue += o.totalAmount
      if (o.customerPhone) phones.add(o.customerPhone)
      if (o.product) {
        for (const p of o.product.split(/[,;|]/).map((x) => x.trim()).filter(Boolean)) {
          productHits.set(p, (productHits.get(p) ?? 0) + 1)
        }
      }
    }
    const won = counts.confirmed + counts.processing + counts.shipped + counts.delivered
    const total = inGov.length
    const aov = won > 0 ? revenue / won : 0
    const conversionRate = total > 0 ? won / total : 0
    let topProduct: string | null = null
    let topHits = 0
    for (const [p, n] of productHits) if (n > topHits) { topProduct = p; topHits = n }

    const recent = [...inGov]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6)

    return {
      ...g,
      total,
      pending: counts.pending,
      confirmed: counts.confirmed,
      processing: counts.processing,
      shipped: counts.shipped,
      delivered: counts.delivered,
      cancelled: counts.cancelled,
      won,
      active: counts.pending,
      lost: counts.cancelled,
      conversionRate,
      revenue,
      aov,
      uniquePhones: phones.size,
      topProduct,
      recent,
    }
  })
}

function FlyTo({ lat, lng, zoom }: { lat: number; lng: number; zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo([lat, lng], zoom, { duration: 0.7 })
  }, [lat, lng, zoom, map])
  return null
}

function InvalidateOnMount() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 50)
    return () => clearTimeout(t)
  }, [map])
  return null
}

export default function MapPage() {
  const { t } = useI18n()
  const { orders } = useData()
  const stats = useMemo(() => buildStats(orders), [orders])
  const [activeCode, setActiveCode] = useState<string | null>(null)
  const active = stats.find((g) => g.code === activeCode) ?? null

  const maxTotal     = Math.max(1, ...stats.map((s) => s.total))
  const totalLeads   = stats.reduce((s, g) => s + g.total, 0)
  const totalWon     = stats.reduce((s, g) => s + g.won, 0)
  const totalRev     = stats.reduce((s, g) => s + g.revenue, 0)
  const activeGovs   = stats.filter((s) => s.total > 0).length
  const overallConv  = totalLeads > 0 ? totalWon / totalLeads : 0

  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  const tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
  const tileAttribution = '&copy; <a href="https://openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>'

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('map.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t('map.subtitle')}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard tone="blue"    icon={MapPin}      label="Gouvernorats"    value={`${activeGovs}/24`} />
        <KpiCard tone="amber"   icon={Target}      label="Total leads"     value={totalLeads} />
        <KpiCard tone="emerald" icon={Package}     label="Conversions"     value={totalWon} />
        <KpiCard tone="purple"  icon={DollarSign}  label="Revenu total"    value={formatDT(totalRev)} />
        <KpiCard tone="blue"    icon={TrendingUp}  label="Taux conversion" value={`${(overallConv * 100).toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Carte</CardTitle>
            <CardDescription>Cliquez sur un point pour voir les détails du gouvernorat.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="rounded-lg overflow-hidden border border-[var(--border)]"
              style={{ height: 520 }}
            >
              <MapContainer
                center={[34.5, 9.5]}
                zoom={6}
                minZoom={5}
                maxZoom={11}
                scrollWheelZoom
                style={{ height: '100%', width: '100%', background: 'var(--surface-2)' }}
              >
                <InvalidateOnMount />
                <TileLayer url={tileUrl} attribution={tileAttribution} />
                {active && <FlyTo lat={active.lat} lng={active.lng} zoom={9} />}

                {stats.map((g) => {
                  const intensity = g.total / maxTotal
                  const radius = 6 + intensity * 16
                  const isActive = g.code === activeCode
                  // Color by conversion: high conversion → emerald, low → amber, none → slate
                  const fillColor = g.total === 0
                    ? '#94A3B8'
                    : g.conversionRate >= 0.5 ? '#10B981'
                    : g.conversionRate >= 0.2 ? '#6366F1'
                    : '#F59E0B'
                  const fillOpacity = g.total > 0 ? 0.3 + intensity * 0.5 : 0.18
                  return (
                    <CircleMarker
                      key={g.code}
                      center={[g.lat, g.lng]}
                      radius={radius}
                      pathOptions={{
                        color: isActive ? '#0F172A' : fillColor,
                        weight: isActive ? 3 : 1.5,
                        fillColor,
                        fillOpacity,
                      }}
                      eventHandlers={{
                        click: () => setActiveCode(g.code),
                      }}
                    >
                      <LTooltip direction="top" offset={[0, -radius / 2]} opacity={1}>
                        <div style={{ fontFamily: 'Inter', fontSize: 11 }}>
                          <div style={{ fontWeight: 600 }}>{g.name}</div>
                          <div style={{ color: '#6B7280' }}>
                            {g.total} lead{g.total === 1 ? '' : 's'} · {g.won} converti{g.won === 1 ? '' : 's'}
                          </div>
                          <div style={{ color: '#6B7280' }}>{formatDT(g.revenue)}</div>
                        </div>
                      </LTooltip>
                    </CircleMarker>
                  )
                })}
              </MapContainer>
            </div>

            <div className="flex items-center justify-between gap-2 mt-3 text-[11px] text-muted-foreground flex-wrap">
              <span>Couleur : taux de conversion par gouvernorat</span>
              <div className="flex items-center gap-3">
                <LegendDot color="#F59E0B" label="< 20%" />
                <LegendDot color="#6366F1" label="20–50%" />
                <LegendDot color="#10B981" label="≥ 50%" />
                <LegendDot color="#94A3B8" label="aucun" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          {active ? (
            <ActiveGovDetail gov={active} onBack={() => setActiveCode(null)} />
          ) : (
            <TopGovList stats={stats} onSelect={setActiveCode} />
          )}
        </Card>
      </div>
    </div>
  )
}

function ActiveGovDetail({ gov, onBack }: { gov: GovStats; onBack: () => void }) {
  return (
    <>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle>{gov.name}</CardTitle>
            <CardDescription>Région · {gov.region}</CardDescription>
          </div>
          <Badge
            tone={gov.total === 0 ? 'neutral' : gov.conversionRate >= 0.5 ? 'emerald' : gov.conversionRate >= 0.2 ? 'blue' : 'amber'}
            className="shrink-0"
          >
            {gov.total === 0 ? 'Inactif' : `${(gov.conversionRate * 100).toFixed(0)}% conv.`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="px-5 pb-5 space-y-4">
          {/* Top KPIs */}
          <div className="grid grid-cols-2 gap-2">
            <Mini icon={Target}     label="Total leads"   value={String(gov.total)} />
            <Mini icon={Package}    label="Confirmées"    value={String(gov.won)} />
            <Mini icon={DollarSign} label="Revenu"        value={formatDT(gov.revenue)} />
            <Mini icon={TrendingUp} label="Panier moyen"  value={gov.won > 0 ? formatDT(gov.aov) : '—'} />
          </div>

          {/* Funnel breakdown bar */}
          {gov.total > 0 && (
            <div>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-2">
                <span>Pipeline</span>
                <span className="font-mono normal-case tracking-normal text-foreground">{gov.total}</span>
              </div>
              <FunnelBar gov={gov} />
              <div className="grid grid-cols-3 gap-2 mt-2 text-[11px]">
                <FunnelLegend tone="amber"   label="En attente" value={gov.active} />
                <FunnelLegend tone="emerald" label="Gagnées"    value={gov.won} />
                <FunnelLegend tone="rose"    label="Perdues"    value={gov.lost} />
              </div>
            </div>
          )}

          {/* Secondary insights */}
          {gov.total > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <InsightRow icon={Phone}       label="Clients uniques" value={String(gov.uniquePhones || gov.total)} />
              <InsightRow icon={ShoppingBag} label="Top produit"     value={gov.topProduct ? truncate(gov.topProduct, 18) : '—'} />
            </div>
          )}

          {/* Recent activity */}
          <div>
            <div className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
              <Clock size={11} strokeWidth={1.75} />
              Activité récente
            </div>
            {gov.recent.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">Aucun lead pour ce gouvernorat.</p>
            ) : (
              <div className="space-y-1.5">
                {gov.recent.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-md border border-[var(--border)] px-3 py-2 hover:border-[var(--border-strong)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-foreground truncate">{safeName(o.customerName)}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge tone={STATUS_TONES[o.status]} className="text-[9px] py-0 h-[16px] px-1.5">
                            {STATUS_LABELS[o.status]}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">{timeAgo(o.createdAt)}</span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold tabular text-foreground shrink-0">
                        {formatDT(o.totalAmount)}
                      </span>
                    </div>
                    {o.product && (
                      <div className="text-[10px] text-muted-foreground mt-1 truncate">{o.product}</div>
                    )}
                    {o.customerPhone && (
                      <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{o.customerPhone}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onBack}
            className="text-[11px] font-medium text-[var(--brand)] hover:underline"
          >
            ← Retour à la liste
          </button>
        </div>
      </CardContent>
    </>
  )
}

function TopGovList({ stats, onSelect }: { stats: GovStats[]; onSelect: (code: string) => void }) {
  const sorted = [...stats].sort((a, b) => b.total - a.total).slice(0, 10)
  return (
    <>
      <CardHeader>
        <CardTitle>Top gouvernorats</CardTitle>
        <CardDescription>Triés par volume de leads · cliquez pour les détails</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-[var(--border)]">
          {sorted.map((g) => (
            <li key={g.code}>
              <button
                onClick={() => onSelect(g.code)}
                className={cn('w-full flex items-center justify-between px-5 py-3 text-left hover:bg-[var(--surface-2)] transition-colors')}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex items-center justify-center text-[11px] font-semibold tabular shrink-0"
                    style={{
                      width: 32, height: 32, borderRadius: 999,
                      background: g.total > 0 ? 'var(--brand-soft)' : 'var(--surface-2)',
                      color: g.total > 0 ? 'var(--brand)' : 'var(--text-muted)',
                    }}
                  >
                    {g.total}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{g.name}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                      <span>{g.region}</span>
                      {g.total > 0 && (
                        <>
                          <span>·</span>
                          <span>{(g.conversionRate * 100).toFixed(0)}% conv.</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-semibold tabular text-foreground">{formatDT(g.revenue)}</div>
                  <div className="text-[10px] text-muted-foreground">{g.won} gagnée{g.won === 1 ? '' : 's'}</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </>
  )
}

function FunnelBar({ gov }: { gov: GovStats }) {
  const seg = (n: number) => (gov.total > 0 ? (n / gov.total) * 100 : 0)
  return (
    <div className="flex h-2.5 w-full rounded-full overflow-hidden border border-[var(--border)]">
      {gov.active > 0 && <div style={{ width: `${seg(gov.active)}%`, background: 'var(--amber-fg)' }} />}
      {gov.won > 0    && <div style={{ width: `${seg(gov.won)}%`,    background: 'var(--emerald-fg)' }} />}
      {gov.lost > 0   && <div style={{ width: `${seg(gov.lost)}%`,   background: 'var(--rose-fg)' }} />}
    </div>
  )
}

function FunnelLegend({ tone, label, value }: { tone: 'amber' | 'emerald' | 'rose'; label: string; value: number }) {
  const colorVar =
    tone === 'amber'   ? 'var(--amber-fg)'
    : tone === 'emerald' ? 'var(--emerald-fg)'
    : 'var(--rose-fg)'
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: colorVar }} />
      <span className="text-muted-foreground truncate">{label}</span>
      <span className="ml-auto font-semibold text-foreground tabular">{value}</span>
    </div>
  )
}

function Mini({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] p-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground font-medium">
        <Icon size={11} strokeWidth={1.75} />
        {label}
      </div>
      <div className="text-base font-semibold text-foreground tabular mt-1">{value}</div>
    </div>
  )
}

function InsightRow({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-md bg-[var(--surface-2)] px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground font-medium">
        <Icon size={10} strokeWidth={1.75} />
        {label}
      </div>
      <div className="text-xs font-semibold text-foreground mt-0.5 truncate">{value}</div>
    </div>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="rounded-full" style={{ width: 8, height: 8, background: color }} />
      <span>{label}</span>
    </span>
  )
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
