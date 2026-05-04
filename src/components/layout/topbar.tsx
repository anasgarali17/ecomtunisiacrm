import { Search, Sun, Moon, Bell, RefreshCw, Languages, Menu, Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useData } from '@/context/data-context'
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

      <div
        className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold"
        style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
      >
        A
      </div>
    </header>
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
