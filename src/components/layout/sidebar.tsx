import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, MessageSquare, AlertTriangle, ShoppingCart,
  Map, Users, BarChart3, Package, Globe, UserCog, FlaskConical,
  Database, Settings, Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useI18n, type TKey } from '@/context/i18n-context'

type NavItem = { to: string; key: TKey; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }

const NAV: NavItem[] = [
  { to: '/',           key: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/messenger',  key: 'nav.messenger', icon: MessageSquare },
  { to: '/alerts',     key: 'nav.alerts',    icon: AlertTriangle },
  { to: '/orders',     key: 'nav.orders',    icon: ShoppingCart },
  { to: '/map',        key: 'nav.map',       icon: Map },
  { to: '/customers',  key: 'nav.customers', icon: Users },
  { to: '/analytics',  key: 'nav.analytics', icon: BarChart3 },
  { to: '/inventory',  key: 'nav.inventory', icon: Package },
  { to: '/pages',      key: 'nav.pages',     icon: Globe },
  { to: '/users',      key: 'nav.users',     icon: UserCog },
  { to: '/sandbox',    key: 'nav.sandbox',   icon: FlaskConical },
  { to: '/database',   key: 'nav.database',  icon: Database },
]

export function Sidebar() {
  const { t } = useI18n()
  return (
    <aside
      className="hidden md:flex flex-col w-60 shrink-0 border-r border-border"
      style={{ background: 'var(--surface)' }}
    >
      {/* Brand */}
      <div className="h-14 flex items-center gap-2.5 px-5 border-b border-border">
        <div
          className="flex items-center justify-center"
          style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--brand)' }}
        >
          <Zap size={16} strokeWidth={2.5} color="#fff" />
        </div>
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-foreground">Vario</span>
          <span className="text-[15px] font-semibold tracking-tight" style={{ color: 'var(--brand)' }}>CRM</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {NAV.map(({ to, key, icon: Icon }) => (
          <NavItemRow key={to} to={to} label={t(key)} Icon={Icon} />
        ))}
      </nav>

      {/* Settings pinned bottom */}
      <div className="border-t border-border p-2.5">
        <NavItemRow to="/settings" label={t('nav.settings')} Icon={Settings} />
      </div>
    </aside>
  )
}

function NavItemRow({
  to,
  label,
  Icon,
}: {
  to: string
  label: string
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm font-medium transition-colors',
          isActive
            ? 'text-foreground'
            : 'text-muted-foreground hover:text-foreground hover:bg-surface-2',
        )
      }
      style={({ isActive }) => (isActive ? { background: 'var(--brand-soft)' } : undefined)}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              className="absolute left-0 top-1/2 -translate-y-1/2 rounded-r-full"
              style={{ width: 2, height: 18, background: 'var(--brand)' }}
            />
          )}
          <Icon size={16} strokeWidth={1.75} />
          <span className="truncate">{label}</span>
        </>
      )}
    </NavLink>
  )
}
