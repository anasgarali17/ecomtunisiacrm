import { Search, Sun, Moon, Bell, RefreshCw, Languages, Menu, Check, Facebook, ChevronDown, LogOut, User } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useData } from '@/context/data-context'
import { useAuth } from '@/context/auth-context'
import { useI18n, type Lang } from '@/context/i18n-context'

interface TopbarProps {
  onMenuClick?: () => void
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const { t, lang, setLang } = useI18n()

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', dark)
    const isCafe   = root.classList.contains('theme-cafe')
    const isSakura = root.classList.contains('theme-sakura')
    const key = isSakura ? (dark ? 'sakura-dark' : 'sakura')
              : isCafe   ? (dark ? 'cafe-dark'   : 'cafe')
              :            (dark ? 'dark'        : 'light')
    localStorage.setItem('vario-theme', key)
  }, [dark])

  return (
    <header
      className="sticky top-0 z-30 h-14 border-b border-border flex items-center px-3 sm:px-6 gap-2 sm:gap-3"
      style={{ background: 'color-mix(in srgb, var(--bg) 92%, transparent)', backdropFilter: 'blur(8px)' }}
    >
      {/* Mobile hamburger */}
      <button
        type="button"
        onClick={onMenuClick}
        className="md:hidden flex items-center justify-center size-9 -ml-1 rounded-md hover:bg-[var(--surface-2)] text-foreground shrink-0"
        aria-label="Ouvrir le menu"
      >
        <Menu size={18} strokeWidth={1.75} />
      </button>

      {/* Search */}
      <div className="relative flex-1 max-w-md min-w-0">
        <Search
          size={15}
          strokeWidth={1.75}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
        />
        <Input
          placeholder={t('app.search')}
          className="pl-9 pr-16 h-9 rounded-full bg-surface-2 border-transparent focus:bg-surface focus:border-border"
        />
        <kbd
          className="absolute right-2 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-0.5 px-1.5 h-5 rounded border border-border text-[10px] font-mono"
          style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
        >
          ⌘K
        </kbd>
      </div>

      <div className="flex-1" />

      <PageFilterMenu />

      <SyncPill />

      {/* Actions */}
      <LanguageMenu lang={lang} setLang={setLang} />

      <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
        <Bell size={16} strokeWidth={1.75} />
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: 'var(--danger)' }} />
      </Button>

      <Button variant="ghost" size="icon" onClick={() => setDark((d) => !d)} aria-label="Toggle theme">
        {dark ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
      </Button>

      <UserMenu />
    </header>
  )
}

function UserMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const initial = (user?.email?.[0] ?? 'A').toUpperCase()
  const label   = user?.email ?? 'Compte'

  const onSignOut = async () => {
    setOpen(false)
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold transition-opacity hover:opacity-90"
        style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
      >
        {initial}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-60 rounded-lg border shadow-lg overflow-hidden z-40"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {user ? (
            <>
              <div className="px-3 py-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                  <div
                    className="h-9 w-9 rounded-full flex items-center justify-center text-[13px] font-semibold shrink-0"
                    style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
                  >
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-foreground truncate">
                      {user.user_metadata?.full_name ?? user.email}
                    </div>
                    <div className="text-[10px] text-muted-foreground truncate">{user.email}</div>
                  </div>
                </div>
              </div>
              <button
                role="menuitem"
                onClick={() => { setOpen(false); navigate('/settings') }}
                className="w-full flex items-center gap-2 px-3 h-9 text-[12px] text-foreground transition-colors hover:bg-[var(--surface-2)]"
              >
                <User size={13} strokeWidth={1.75} />
                <span>Profil & paramètres</span>
              </button>
              <button
                role="menuitem"
                onClick={onSignOut}
                className="w-full flex items-center gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                style={{ color: 'var(--rose-fg)' }}
              >
                <LogOut size={13} strokeWidth={1.75} />
                <span>Se déconnecter</span>
              </button>
            </>
          ) : (
            <button
              role="menuitem"
              onClick={() => { setOpen(false); navigate('/login') }}
              className="w-full flex items-center gap-2 px-3 h-9 text-[12px] text-foreground transition-colors hover:bg-[var(--surface-2)]"
            >
              <User size={13} strokeWidth={1.75} />
              <span>Se connecter</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

const LANG_OPTIONS: { key: Lang; code: string; label: string; native: string }[] = [
  { key: 'fr', code: 'FR', label: 'French',  native: 'Français' },
  { key: 'en', code: 'EN', label: 'English', native: 'English' },
  { key: 'ar', code: 'AR', label: 'Arabic',  native: 'العربية' },
]

function LanguageMenu({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const current = LANG_OPTIONS.find((o) => o.key === lang) ?? LANG_OPTIONS[0]

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className="relative hidden sm:inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors hover:bg-[var(--surface-2)]"
        style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change language"
      >
        <Languages size={12} strokeWidth={1.75} />
        <span className="tabular">{current.code}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-44 rounded-lg border shadow-lg overflow-hidden z-40"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {LANG_OPTIONS.map((opt) => {
            const active = opt.key === lang
            return (
              <button
                key={opt.key}
                role="menuitemradio"
                aria-checked={active}
                onClick={() => { setLang(opt.key); setOpen(false) }}
                className="w-full flex items-center justify-between gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                style={{ color: active ? 'var(--brand)' : 'var(--text-secondary)', background: active ? 'var(--brand-soft)' : 'transparent' }}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center text-[10px] font-bold tabular w-7 h-5 rounded"
                        style={{ background: active ? 'var(--brand)' : 'var(--surface-2)', color: active ? '#fff' : 'var(--text-secondary)' }}>
                    {opt.code}
                  </span>
                  <span className="font-medium">{opt.native}</span>
                </span>
                {active && <Check size={13} strokeWidth={2.4} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PageFilterMenu() {
  const { pages, pageFilter, setPageFilter, conversations } = useData()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  // Build selectable options: pages from `pages` table + any orphan page_ids found in conversations
  const allPages = (() => {
    const map = new Map<string, string>()
    for (const p of pages) map.set(p.id, p.name)
    for (const c of conversations) {
      if (c.pageId && !map.has(c.pageId)) map.set(c.pageId, c.pageName ?? `Page ${c.pageId.slice(-6)}`)
    }
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  })()

  const current = pageFilter === 'all'
    ? null
    : allPages.find((p) => p.id === pageFilter) ?? { id: pageFilter, name: `Page ${pageFilter.slice(-6)}` }

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (allPages.length === 0) return null

  const isFiltered = pageFilter !== 'all'

  return (
    <div ref={wrapRef} className="relative hidden sm:inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 h-7 pl-2 pr-2 rounded-full text-[11px] font-semibold transition-colors hover:opacity-90 max-w-[180px]"
        style={{
          border: `1px solid ${isFiltered ? 'var(--brand)' : 'var(--border)'}`,
          background: isFiltered ? 'var(--brand-soft)' : 'transparent',
          color: isFiltered ? 'var(--brand)' : 'var(--text-secondary)',
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Filtre par page"
        title={current ? current.name : 'Toutes les pages'}
      >
        <Facebook size={12} strokeWidth={2} />
        <span className="truncate">{current ? current.name : 'Toutes les pages'}</span>
        <ChevronDown size={11} strokeWidth={2} className="shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-60 rounded-lg border shadow-lg overflow-hidden z-40"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wide font-semibold text-muted-foreground">
            Filtre par page
          </div>
          <button
            role="menuitemradio"
            aria-checked={pageFilter === 'all'}
            onClick={() => { setPageFilter('all'); setOpen(false) }}
            className="w-full flex items-center justify-between gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
            style={{
              color: pageFilter === 'all' ? 'var(--brand)' : 'var(--text-secondary)',
              background: pageFilter === 'all' ? 'var(--brand-soft)' : 'transparent',
            }}
          >
            <span className="font-medium">Toutes les pages</span>
            <span className="text-[10px] text-muted-foreground">{allPages.length}</span>
            {pageFilter === 'all' && <Check size={13} strokeWidth={2.4} />}
          </button>
          <div className="max-h-[280px] overflow-y-auto border-t border-[var(--border)]">
            {allPages.map((p) => {
              const active = p.id === pageFilter
              return (
                <button
                  key={p.id}
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => { setPageFilter(p.id); setOpen(false) }}
                  className="w-full flex items-center justify-between gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                  style={{
                    color: active ? 'var(--brand)' : 'var(--text-secondary)',
                    background: active ? 'var(--brand-soft)' : 'transparent',
                  }}
                  title={p.name}
                >
                  <span className="font-medium truncate">{p.name}</span>
                  {active && <Check size={13} strokeWidth={2.4} className="shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function SyncPill() {
  const { source, loading, lastSyncAt, error, refresh } = useData()
  const { t, lang } = useI18n()

  const cfg = (() => {
    if (loading)               return { label: t('sync.loading'),  bg: 'var(--amber-bg)',     fg: 'var(--amber-fg)',     dot: 'var(--warning)', pulse: true }
    if (error)                 return { label: t('sync.error'),    bg: 'var(--rose-bg)',      fg: 'var(--rose-fg)',      dot: 'var(--danger)',  pulse: false }
    if (source === 'supabase') return { label: t('sync.supabase'), bg: 'var(--success-soft)', fg: 'var(--success)',      dot: 'var(--success)', pulse: true }
    if (source === 'mixed')    return { label: t('sync.mixed'),    bg: 'var(--amber-bg)',     fg: 'var(--amber-fg)',     dot: 'var(--warning)', pulse: false }
    return { label: t('sync.mock'), bg: 'var(--surface-2)', fg: 'var(--text-secondary)', dot: 'var(--text-muted)', pulse: false }
  })()

  const tooltip = error
    ? `${t('sync.error')} : ${error}`
    : lastSyncAt
    ? `${t('sync.lastSync')} : ${lastSyncAt.toLocaleTimeString(lang === 'ar' ? 'ar-TN' : lang === 'en' ? 'en-US' : 'fr-FR')}`
    : ''

  return (
    <button
      onClick={() => refresh()}
      title={tooltip}
      className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-[11px] font-medium transition-opacity hover:opacity-80"
      style={{ background: cfg.bg, color: cfg.fg }}
    >
      {loading ? (
        <RefreshCw size={10} strokeWidth={2} className="animate-spin" />
      ) : (
        <span className="relative inline-flex w-1.5 h-1.5">
          {cfg.pulse && (
            <span className="absolute inline-flex w-full h-full rounded-full opacity-60 animate-ping" style={{ background: cfg.dot }} />
          )}
          <span className="relative inline-flex w-1.5 h-1.5 rounded-full" style={{ background: cfg.dot }} />
        </span>
      )}
      {cfg.label}
    </button>
  )
}
