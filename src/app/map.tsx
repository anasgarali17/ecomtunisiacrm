import { useMemo, useState, useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip as LTooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Package, DollarSign, TrendingUp } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn, formatDT, safeName } from '@/lib/utils'
import { governorates } from '@/data/governorates'
import { useData } from '@/context/data-context'
import { useI18n } from '@/context/i18n-context'
import { KpiCard } from '@/components/ui/kpi-card'
import type { Order } from '@/types'

interface GovStats {
  code: string
  name: string
  region: string
  lat: number
  lng: number
  ordersCount: number
  revenue: number
}

function buildStats(orders: Order[]): GovStats[] {
  const byName = new Map<string, { count: number; revenue: number }>()
  for (const o of orders) {
    const k = o.governorate ?? ''
    const e = byName.get(k) ?? { count: 0, revenue: 0 }
    e.count += 1
    e.revenue += o.totalAmount
    byName.set(k, e)
  }
  return governorates.map((g) => ({
    ...g,
    ordersCount: byName.get(g.name)?.count ?? 0,
    revenue:     byName.get(g.name)?.revenue ?? 0,
  }))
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

  const maxOrders   = Math.max(1, ...stats.map((s) => s.ordersCount))
  const totalOrders = stats.reduce((s, g) => s + g.ordersCount, 0)
  const totalRev    = stats.reduce((s, g) => s + g.revenue, 0)
  const activeGovs  = stats.filter((s) => s.ordersCount > 0).length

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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={MapPin}     label="Gouvernorats"    value={`${activeGovs}/24`} />
        <KpiCard tone="emerald" icon={Package}    label="Total commandes" value={totalOrders} />
        <KpiCard tone="purple"  icon={DollarSign} label="Revenu total"    value={formatDT(totalRev)} />
        <KpiCard tone="amber"   icon={TrendingUp} label="Top région"      value={topRegion(stats)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Carte</CardTitle>
            <CardDescription>Cliquez sur un point pour voir le détail.</CardDescription>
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
                  const intensity = g.ordersCount / maxOrders
                  const radius = 6 + intensity * 16
                  const isActive = g.code === activeCode
                  const fillColor = g.ordersCount > 0 ? '#6366F1' : '#94A3B8'
                  const fillOpacity = g.ordersCount > 0 ? 0.25 + intensity * 0.55 : 0.18
                  return (
                    <CircleMarker
                      key={g.code}
                      center={[g.lat, g.lng]}
                      radius={radius}
                      pathOptions={{
                        color: isActive ? '#4F46E5' : fillColor,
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
                            {g.ordersCount} commande{g.ordersCount === 1 ? '' : 's'} · {formatDT(g.revenue)}
                          </div>
                        </div>
                      </LTooltip>
                    </CircleMarker>
                  )
                })}
              </MapContainer>
            </div>

            <div className="flex items-center justify-between gap-2 mt-3 text-[11px] text-muted-foreground">
              <span>Densité : commandes par gouvernorat</span>
              <div className="flex items-center gap-1.5">
                <span>Faible</span>
                <div className="flex h-2 w-32 rounded-full overflow-hidden border border-[var(--border)]">
                  {[0.2, 0.4, 0.6, 0.8].map((op) => (
                    <div key={op} className="flex-1" style={{ background: `rgba(99, 102, 241, ${op})` }} />
                  ))}
                </div>
                <span>Élevée</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{active ? active.name : 'Top gouvernorats'}</CardTitle>
            <CardDescription>
              {active ? `Région : ${active.region}` : 'Triés par volume de commandes'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {active ? (
              <div className="px-5 pb-5 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Mini label="Commandes" value={String(active.ordersCount)} />
                  <Mini label="Revenu"    value={formatDT(active.revenue)} />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold mb-2">
                    Commandes récentes
                  </div>
                  <div className="space-y-2">
                    {orders.filter((o) => o.governorate === active.name).slice(0, 5).map((o) => (
                      <div key={o.id} className="rounded-md border border-[var(--border)] px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-foreground truncate">{safeName(o.customerName)}</div>
                          <div className="text-[11px] text-muted-foreground font-mono">{o.id}</div>
                        </div>
                        <span className="text-xs font-semibold tabular text-foreground shrink-0">{formatDT(o.totalAmount)}</span>
                      </div>
                    ))}
                    {orders.filter((o) => o.governorate === active.name).length === 0 && (
                      <p className="text-xs text-muted-foreground">Aucune commande pour ce gouvernorat.</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setActiveCode(null)}
                  className="text-[11px] font-medium text-[var(--brand)] hover:underline"
                >
                  ← Retour à la liste
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {[...stats].sort((a, b) => b.ordersCount - a.ordersCount).slice(0, 8).map((g) => (
                  <li key={g.code}>
                    <button
                      onClick={() => setActiveCode(g.code)}
                      className={cn('w-full flex items-center justify-between px-5 py-3 text-left hover:bg-[var(--surface-2)] transition-colors')}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="flex items-center justify-center text-[10px] font-semibold tabular shrink-0"
                          style={{
                            width: 28, height: 28, borderRadius: 999,
                            background: g.ordersCount > 0 ? 'var(--brand-soft)' : 'var(--surface-2)',
                            color: g.ordersCount > 0 ? 'var(--brand)' : 'var(--text-muted)',
                          }}
                        >
                          {g.ordersCount}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-foreground truncate">{g.name}</div>
                          <div className="text-[11px] text-muted-foreground">{g.region}</div>
                        </div>
                      </div>
                      <Badge tone="neutral" className="text-[10px]">{formatDT(g.revenue)}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function topRegion(stats: GovStats[]): string {
  const byRegion = new Map<string, number>()
  for (const s of stats) byRegion.set(s.region, (byRegion.get(s.region) ?? 0) + s.ordersCount)
  let best: { name: string; count: number } | null = null
  for (const [name, count] of byRegion) {
    if (!best || count > best.count) best = { name, count }
  }
  return best?.count ? best.name : '—'
}


function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] p-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">{label}</div>
      <div className="text-base font-semibold text-foreground tabular mt-1">{value}</div>
    </div>
  )
}
