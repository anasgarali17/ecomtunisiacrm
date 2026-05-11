import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, MessageSquare, AlertTriangle, ShoppingCart,
  Map, Users, BarChart3, Package, Globe, UserCog,
  Database, Settings, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useI18n, type TKey } from '@/context/i18n-context'
import { useAuth } from '@/context/auth-context'
import { VarioLogo } from '@/components/brand/vario-logo'

type NavItem = {
  to: string
  key: TKey
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
  adminOnly?: boolean
  managerOnly?: boolean
}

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
  { to: '/users',      key: 'nav.users',     icon: UserCog, managerOnly: true },
  { to: '/database',   key: 'nav.database',  icon: Database, adminOnly: true },
]

interface SidebarProps {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const { t } = useI18n()
  const { isAdmin, isManager } = useAuth()
  const visibleNav = NAV.filter((item) => {
    if (item.adminOnly && !isAdmin) return false
    if (item.managerOnly && !isManager) return false
    return true
  })

  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [mobileOpen])

  useEffect(() => {
    if (!mobileOpen || !onMobileClose) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onMobileClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mobileOpen, onMobileClose])

  return (
    <>
      <div
        onClick={onMobileClose}
        className={cn(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden transition-opacity duration-200',
          mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none',
        )}
        aria-hidden
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col w-64 shrink-0 border-r border-border',
          'transition-transform duration-200 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'md:sticky md:top-0 md:h-screen md:w-60 md:translate-x-0',
        )}
        style={{ background: 'var(--surface)' }}
      >
        <div className="h-14 flex items-center justify-between gap-2.5 px-4 border-b border-border">
          <div className="flex items-center min-w-0">
            <VarioLogo size={40} radius={8} />
          </div>
          <button
            type="button"
            onClick={onMobileClose}
            className="md:hidden flex items-center justify-center size-8 rounded-md hover:bg-[var(--surface-2)] text-muted-foreground"
            aria-label="Fermer le menu"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {visibleNav.map(({ to, key, icon: Icon }) => (
            <NavItemRow key={to} to={to} label={t(key)} Icon={Icon} onNavigate={onMobileClose} />
          ))}
        </nav>

        <div className="border-t border-border p-2.5">
          <NavItemRow to="/settings" label={t('nav.settings')} Icon={Settings} onNavigate={onMobileClose} />
        </div>
      </aside>
    </>
  )
}

function NavItemRow({
  to,
  label,
  Icon,
  onNavigate,
}: {
  to: string
  label: string
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
  onNavigate?: () => void
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={() => {
        if (window.matchMedia('(max-width: 767px)').matches) onNavigate?.()
      }}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-2.5 h-10 md:h-9 px-3 rounded-lg text-sm font-medium transition-colors',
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
