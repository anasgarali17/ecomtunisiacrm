import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { TrendingUp, TrendingDown, Users, DollarSign, Globe } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { useData } from '@/context/data-context'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'

export default function AnalyticsPage() {
  const { t } = useI18n()
  const { orders, conversations } = useData()
  const [pageFilter, setPageFilter] = useState<'all' | string>('all')

  // All known pages (from orders + conversations)
  const allPages = useMemo(() => {
    const set = new Set<string>()
    for (const o of orders)        if (o.pageName) set.add(o.pageName)
    for (const c of conversations) if (c.pageName) set.add(c.pageName)
    return [...set].sort()
  }, [orders, conversations])

  // Apply page filter to orders + conversations
  const filteredOrders = useMemo(
    () => pageFilter === 'all' ? orders : orders.filter((o) => o.pageName === pageFilter),
    [orders, pageFilter],
  )
  const filteredConversations = useMemo(
    () => pageFilter === 'all' ? conversations : conversations.filter((c) => c.pageName === pageFilter),
    [conversations, pageFilter],
  )

  const ordersByGov = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of filteredOrders) {
      const k = o.governorate ?? 'Inconnu'
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [filteredOrders])

  const ordersByPage = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of filteredOrders) {
      const k = o.pageName ?? 'Inconnu'
      m.set(k, (m.get(k) ?? 0) + o.totalAmount)
    }
    return [...m.entries()].map(([name, value]) => ({ name, value }))
  }, [filteredOrders])

  // Real 7-day trend: conversations by last activity, orders by creation date.
  const weeklyTrend = useMemo(() => {
    const now = new Date()
    const days: { day: string; conversations: number; orders: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1)
      const inDay = (iso: string | null | undefined) => {
        if (!iso) return false
        const t = new Date(iso).getTime()
        return t >= start.getTime() && t < end.getTime()
      }
      days.push({
        day: start.toLocaleDateString('fr-FR', { weekday: 'short' }),
        conversations: filteredConversations.filter((c) => inDay(c.lastActive)).length,
        orders: filteredOrders.filter((o) => inDay(o.createdAt)).length,
      })
    }
    return days
  }, [filteredConversations, filteredOrders])

  // Real top products aggregated from orders (multi-product rows split on +/,).
  const topProducts = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of filteredOrders) {
      for (const p of (o.product ?? '').split(/[+,]/).map((s) => s.trim()).filter(Boolean)) {
        m.set(p, (m.get(p) ?? 0) + 1)
      }
    }
    return [...m.entries()]
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6)
  }, [filteredOrders])

  // Live KPIs derived from filtered data
  const totalConversations = filteredConversations.length
  const confirmed = filteredOrders.filter((o) => o.status === 'confirmed' || o.status === 'delivered').length
  const totalRev   = filteredOrders.reduce((s, o) => s + o.totalAmount, 0)
  const conversionRate = totalConversations > 0
    ? +((confirmed / totalConversations) * 100).toFixed(1)
    : 0
  const abandonRate = totalConversations > 0
    ? +(((totalConversations - confirmed) / totalConversations) * 100).toFixed(1)
    : 0

  const PIE_COLORS = ['#6366F1', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6']

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('analytics.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('analytics.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Globe size={14} className="text-muted-foreground" />
          <select
            value={pageFilter}
            onChange={(e) => setPageFilter(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand min-w-[200px]"
          >
            <option value="all">Toutes les pages ({allPages.length})</option>
            {allPages.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Headline KPIs — derived from filtered data */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={Users}        label="Conversations" value={totalConversations} />
        <KpiCard tone="emerald" icon={TrendingUp}   label="Conversions"   value={confirmed} hint={`${conversionRate}% taux`} />
        <KpiCard tone="purple"  icon={DollarSign}   label="Revenu"        value={formatDT(totalRev)} />
        <KpiCard tone="amber"   icon={TrendingDown} label="Abandon"       value={`${abandonRate}%`} deltaPositive={false} />
      </div>

      {/* Trend (full-width) */}
      <Card>
        <CardHeader>
          <CardTitle>Conversations & commandes</CardTitle>
          <CardDescription>Évolution sur 7 jours</CardDescription>
        </CardHeader>
        <CardContent>
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrend} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="convGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"  stopColor="#6366F1" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ordGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"  stopColor="#10B981" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 8, fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="conversations" stroke="#6366F1" strokeWidth={2} fill="url(#convGrad)" />
                <Area type="monotone" dataKey="orders"        stroke="#10B981" strokeWidth={2} fill="url(#ordGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Two-column row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top produits</CardTitle>
            <CardDescription>Volume de ventes</CardDescription>
          </CardHeader>
          <CardContent>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" stroke="var(--text-muted)" fontSize={11} width={100} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 8, fontSize: 12,
                    }}
                  />
                  <Bar dataKey="sales" fill="#6366F1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenu par page</CardTitle>
            <CardDescription>Répartition par boutique</CardDescription>
          </CardHeader>
          <CardContent>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ordersByPage}
                    dataKey="value"
                    nameKey="name"
                    cx="50%" cy="50%"
                    innerRadius={60} outerRadius={100}
                    paddingAngle={2}
                    stroke="var(--surface)"
                  >
                    {ordersByPage.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: any) => formatDT(Number(v))}
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 8, fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-3 justify-center mt-2">
              {ordersByPage.map((p, i) => (
                <div key={p.name} className="flex items-center gap-1.5 text-xs">
                  <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-muted-foreground">{p.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Governorate breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Commandes par gouvernorat</CardTitle>
          <CardDescription>Distribution géographique</CardDescription>
        </CardHeader>
        <CardContent>
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ordersByGov} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 8, fontSize: 12,
                  }}
                />
                <Bar dataKey="value" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

