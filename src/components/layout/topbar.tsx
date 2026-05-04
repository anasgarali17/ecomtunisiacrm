import { Search, Sun, Moon, Bell, RefreshCw, Languages, Menu } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useData } from '@/context/data-context'
import { useI18n } from '@/context/i18n-context'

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

      <SyncPill />

      {/* Actions */}
      <button
        onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
        className="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors hover:bg-[var(--surface-2)]"
        style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
        aria-label="Toggle language"
        title={lang === 'fr' ? 'العربية' : 'Français'}
      >
        <Languages size={12} strokeWidth={1.75} />
        <span className="tabular">{lang === 'fr' ? 'FR' : 'AR'}</span>
      </button>

      <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
        <Bell size={16} strokeWidth={1.75} />
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: 'var(--danger)' }} />
      </Button>

      <Button variant="ghost" size="icon" onClick={() => setDark((d) => !d)} aria-label="Toggle theme">
        {dark ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
      </Button>

      <div
        className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold"
        style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
      >
        A
      </div>
    </header>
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
    ? `${t('sync.lastSync')} : ${lastSyncAt.toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}`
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
