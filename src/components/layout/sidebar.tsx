import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, MessageSquare, AlertTriangle, ShoppingCart,
  Map, Users, BarChart3, Package, Globe, UserCog,
  Database, Settings, X, Bot, PhoneCall, Truck, Wallet, Factory, PackagePlus,
  RotateCcw, Megaphone,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useI18n, type TKey } from '@/context/i18n-context'
import { useAuth } from '@/context/auth-context'
import { VarioLogo } from '@/components/brand/vario-logo'

type NavItem = {
  to: string
  key?: TKey
  label?: string
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
  adminOnly?: boolean
  managerOnly?: boolean
}

type NavGroup = { title: string | null; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [{ to: '/', key: 'nav.dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Opérations',
    items: [
      { to: '/orders',       key: 'nav.orders',   icon: ShoppingCart },
      { to: '/confirmation', label: 'Confirmation', icon: PhoneCall },
      { to: '/delivery',     label: 'Livraison',    icon: Truck },
      { to: '/customers',    key: 'nav.customers', icon: Users },
      { to: '/renewals',     label: 'Relances',     icon: RotateCcw },
    ],
  },
  {
    title: 'Canaux',
    items: [
      { to: '/messenger', key: 'nav.messenger', icon: MessageSquare },
      { to: '/alerts',    key: 'nav.alerts',    icon: AlertTriangle },
      { to: '/pages',     key: 'nav.pages',     icon: Globe },
      { to: '/chatbots',  key: 'nav.chatbots',  icon: Bot },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/inventory', key: 'nav.inventory', icon: Package },
      { to: '/suppliers', label: 'Fournisseurs', icon: Factory },
      { to: '/purchases', label: 'Achats',       icon: PackagePlus },
    ],
  },
  {
    title: 'Pilotage',
    items: [
      { to: '/analytics', key: 'nav.analytics', icon: BarChart3 },
      { to: '/finance',   label: 'Finance',     icon: Wallet },
      { to: '/marketing', label: 'Marketing',   icon: Megaphone },
      { to: '/map',       key: 'nav.map',       icon: Map },
    ],
  },
  {
    title: 'Système',
    items: [
      { to: '/users',    key: 'nav.users',    icon: UserCog, managerOnly: true },
      { to: '/database', key: 'nav.database', icon: Database, adminOnly: true },
    ],
  },
]

interface SidebarProps {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const { t } = useI18n()
  const { isAdmin, isManager } = useAuth()
  const visibleGroups = NAV_GROUPS
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        if (item.adminOnly && !isAdmin) return false
        if (item.managerOnly && !isManager) return false
        return true
      }),
    }))
    .filter((g) => g.items.length > 0)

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

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-3">
          {visibleGroups.map((g, gi) => (
            <div key={g.title ?? gi} className="space-y-0.5">
              {g.title && (
                <div className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {g.title}
                </div>
              )}
              {g.items.map(({ to, key, label, icon: Icon }) => (
                <NavItemRow key={to} to={to} label={label ?? (key ? t(key) : to)} Icon={Icon} onNavigate={onMobileClose} />
              ))}
            </div>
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
