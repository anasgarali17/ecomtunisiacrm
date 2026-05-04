import { CheckCircle, MessageSquare, Phone, DollarSign, TrendingUp } from 'lucide-react'
import { StatCard } from '@/features/dashboard/stat-card'
import { TrendChart } from '@/features/dashboard/trend-chart'
import { RecentConversations } from '@/features/dashboard/recent-conversations'
import { TopProducts } from '@/features/dashboard/top-products'
import { OrdersTable } from '@/features/dashboard/orders-table'
import { useData } from '@/context/data-context'
import { useI18n } from '@/context/i18n-context'
import { formatDT } from '@/lib/utils'

export default function DashboardPage() {
  const { t } = useI18n()
  const { orders, conversations } = useData()
  const confirmedOrders = orders.filter((o) => o.status === 'confirmed' || o.status === 'delivered').length
  const activeOrders    = orders.filter((o) => o.status === 'pending' || o.status === 'processing' || o.status === 'shipped').length
  const totalRevenue    = orders.reduce((s, o) => s + o.totalAmount, 0)
  const totalConversations = conversations.length
  const conversionRate  = totalConversations > 0 ? +((confirmedOrders / totalConversations) * 100).toFixed(1) : 0
  const stats = { confirmedOrders, activeOrders, totalRevenue, totalConversations, conversionRate }
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      {/* Page header */}
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">
          {t('dash.title')}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t('dash.subtitle')}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          tone="emerald"
          icon={CheckCircle}
          label={t('dash.kpi.confirmed')}
          value={stats.confirmedOrders}
          delta={15.2}
          hint={t('dash.kpi.vs7d')}
        />
        <StatCard
          tone="blue"
          icon={MessageSquare}
          label={t('dash.kpi.conversations')}
          value={stats.totalConversations}
          delta={12.5}
          hint={t('dash.kpi.vs7d')}
        />
        <StatCard
          tone="amber"
          icon={Phone}
          label={t('dash.kpi.activeOrders')}
          value={stats.activeOrders}
          delta={8.3}
          hint={t('dash.kpi.vs7d')}
        />
        <StatCard
          tone="purple"
          icon={DollarSign}
          label={t('dash.kpi.revenue')}
          value={formatDT(stats.totalRevenue)}
          delta={18.7}
          hint={t('dash.kpi.vs7d')}
        />
        <StatCard
          tone="rose"
          icon={TrendingUp}
          label={t('dash.kpi.conversion')}
          value={`${stats.conversionRate}%`}
          delta={3.1}
          hint={t('dash.kpi.vs7d')}
        />
      </div>

      {/* Main chart */}
      <TrendChart />

      {/* Bottom grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <RecentConversations />
        </div>
        <div className="lg:col-span-2">
          <TopProducts />
        </div>
      </div>

      {/* Orders table */}
      <OrdersTable />
    </div>
  )
}
