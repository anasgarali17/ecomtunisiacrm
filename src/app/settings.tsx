import { useState } from 'react'
import { Palette, Globe, Webhook, Key, Eye, EyeOff, Copy, Check } from 'lucide-react'
import { useI18n, type TKey } from '@/context/i18n-context'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type Tab = 'appearance' | 'language' | 'webhook' | 'api'

const TABS: { key: Tab; labelKey: TKey; icon: any }[] = [
  { key: 'appearance', labelKey: 'settings.tab.appearance', icon: Palette },
  { key: 'language',   labelKey: 'settings.tab.language',   icon: Globe   },
  { key: 'webhook',    labelKey: 'settings.tab.webhook',    icon: Webhook },
  { key: 'api',        labelKey: 'settings.tab.api',        icon: Key     },
]

export default function SettingsPage() {
  const { t } = useI18n()
  const [tab, setTab] = useState<Tab>('appearance')

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('settings.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t('settings.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-6">
        {/* Tabs */}
        <nav className="flex lg:flex-col gap-1 overflow-x-auto">
          {TABS.map((tab2) => {
            const Icon = tab2.icon
            const active = tab === tab2.key
            return (
              <button
                key={tab2.key}
                onClick={() => setTab(tab2.key)}
                className={cn(
                  'shrink-0 flex items-center gap-2 px-3 h-9 rounded-md text-sm font-medium transition-colors text-left',
                  active
                    ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
                )}
              >
                <Icon size={14} strokeWidth={1.75} />
                {t(tab2.labelKey)}
              </button>
            )
          })}
        </nav>

        {/* Panel */}
        <div>
          {tab === 'appearance' && <AppearancePanel />}
          {tab === 'language'   && <LanguagePanel />}
          {tab === 'webhook'    && <WebhookPanel />}
          {tab === 'api'        && <ApiPanel />}
        </div>
      </div>
    </div>
  )
}

type ThemeKey = 'light' | 'dark' | 'cafe' | 'cafe-dark' | 'sakura' | 'sakura-dark' | 'system'

export function applyTheme(next: ThemeKey) {
  const root = document.documentElement
  root.classList.remove('dark', 'theme-cafe', 'theme-sakura')
  if (next === 'dark')             root.classList.add('dark')
  else if (next === 'cafe')        root.classList.add('theme-cafe')
  else if (next === 'cafe-dark')   root.classList.add('theme-cafe', 'dark')
  else if (next === 'sakura')      root.classList.add('theme-sakura')
  else if (next === 'sakura-dark') root.classList.add('theme-sakura', 'dark')
  else if (next === 'system') {
    const prefers = window.matchMedia('(prefers-color-scheme: dark)').matches
    if (prefers) root.classList.add('dark')
  }
  localStorage.setItem('vario-theme', next)
}

export function currentTheme(): ThemeKey {
  const stored = localStorage.getItem('vario-theme') as ThemeKey | null
  if (stored) return stored
  const root = document.documentElement
  const cafe   = root.classList.contains('theme-cafe')
  const sakura = root.classList.contains('theme-sakura')
  const dark   = root.classList.contains('dark')
  if (sakura && dark) return 'sakura-dark'
  if (sakura)         return 'sakura'
  if (cafe && dark)   return 'cafe-dark'
  if (cafe)           return 'cafe'
  return dark ? 'dark' : 'light'
}

function AppearancePanel() {
  const [theme, setTheme] = useState<ThemeKey>(currentTheme())

  function apply(next: ThemeKey) {
    setTheme(next)
    applyTheme(next)
  }

  const SWATCHES: { key: ThemeKey; label: string; bg: string; ring?: string }[] = [
    { key: 'light',        label: 'Clair',         bg: '#FFFFFF' },
    { key: 'dark',         label: 'Sombre',        bg: '#1C1917' },
    { key: 'cafe',         label: 'Café',          bg: 'linear-gradient(135deg, #F1F0E5 0%, #E4C7B8 100%)', ring: '#A37764' },
    { key: 'cafe-dark',    label: 'Café sombre',   bg: 'linear-gradient(135deg, #2D2521 0%, #3C332E 100%)', ring: '#C39E88' },
    { key: 'sakura',       label: 'Sakura',        bg: 'linear-gradient(135deg, #FAF5FA 0%, #F3E4F6 100%)', ring: '#DB2777' },
    { key: 'sakura-dark',  label: 'Sakura sombre', bg: 'linear-gradient(135deg, #221D27 0%, #2C2632 100%)', ring: '#DB2777' },
    { key: 'system',       label: 'Système',       bg: 'linear-gradient(135deg, #FFFFFF 50%, #1C1917 50%)' },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Apparence</CardTitle>
        <CardDescription>Choisissez comment Vario CRM s'affiche pour vous.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SWATCHES.map((s) => (
            <button
              key={s.key}
              onClick={() => apply(s.key)}
              className={cn(
                'rounded-lg border p-3 text-left transition-colors',
                theme === s.key ? 'border-[var(--brand)] bg-[var(--brand-soft)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]',
              )}
            >
              <div
                className="h-16 rounded-md mb-2"
                style={{ background: s.bg, border: `1px solid ${s.ring ?? 'var(--border)'}` }}
              />
              <div className="text-sm font-medium text-foreground">{s.label}</div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function LanguagePanel() {
  const { lang, setLang } = useI18n()
  const LANGS: { key: 'fr' | 'en' | 'ar'; label: string; sub: string }[] = [
    { key: 'fr', label: 'Français',           sub: 'Langue par défaut' },
    { key: 'en', label: 'English',            sub: 'Interface in English' },
    { key: 'ar', label: 'العربية (Tunisien)', sub: 'Avec dialecte tunisien' },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Langue</CardTitle>
        <CardDescription>Langue de l'interface utilisateur.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {LANGS.map((l) => (
          <button
            key={l.key}
            onClick={() => setLang(l.key)}
            className={cn(
              'w-full flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors',
              lang === l.key ? 'border-[var(--brand)] bg-[var(--brand-soft)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]',
            )}
          >
            <div>
              <div className="text-sm font-medium text-foreground">{l.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{l.sub}</div>
            </div>
            {lang === l.key && <Check size={16} strokeWidth={2} className="text-[var(--brand)]" />}
          </button>
        ))}
      </CardContent>
    </Card>
  )
}

function WebhookPanel() {
  const [url, setUrl] = useState('https://variocrm.app/webhooks/messenger')
  const [enabled, setEnabled] = useState(true)
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Webhook Messenger</CardTitle>
            <CardDescription>Réception des événements Meta en temps réel.</CardDescription>
          </div>
          <Badge tone={enabled ? 'emerald' : 'rose'} dot>{enabled ? 'Actif' : 'Désactivé'}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-xs font-medium text-foreground">URL du webhook</label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} className="mt-1.5 font-mono text-xs" />
          <p className="text-[11px] text-muted-foreground mt-1.5">
            Configurez cette URL dans le tableau de bord Meta for Developers.
          </p>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[var(--border)] px-4 py-3">
          <div>
            <div className="text-sm font-medium text-foreground">Activer le webhook</div>
            <div className="text-xs text-muted-foreground mt-0.5">Recevoir les événements message_received et order_placed.</div>
          </div>
          <button
            onClick={() => setEnabled(!enabled)}
            className="relative shrink-0"
            style={{
              width: 36, height: 20, borderRadius: 999,
              background: enabled ? 'var(--brand)' : 'var(--surface-2)',
              transition: 'background 0.15s',
            }}
          >
            <span
              className="absolute top-0.5 bg-white"
              style={{
                width: 16, height: 16, borderRadius: 999,
                left: enabled ? 18 : 2,
                transition: 'left 0.15s',
                boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
              }}
            />
          </button>
        </div>
        <Button variant="outline" size="sm">Tester l'envoi</Button>
      </CardContent>
    </Card>
  )
}

function ApiPanel() {
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const key = 'vario_sk_live_29d8fb3a7c4e1b9a0f6e2d8c1b4a7f3e'

  function copy() {
    navigator.clipboard.writeText(key)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Clés API</CardTitle>
        <CardDescription>Authentifiez vos requêtes vers l'API Vario.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-sm font-medium text-foreground">Clé secrète live</div>
              <div className="text-xs text-muted-foreground mt-0.5">Créée le 12 mars 2026</div>
            </div>
            <Badge tone="emerald" dot>Active</Badge>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono px-3 py-2 rounded-md bg-[var(--surface-2)] text-foreground truncate">
              {revealed ? key : '•'.repeat(40)}
            </code>
            <Button variant="ghost" size="icon" onClick={() => setRevealed(!revealed)}>
              {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
            </Button>
            <Button variant="ghost" size="icon" onClick={copy}>
              {copied ? <Check size={14} className="text-[var(--success)]" /> : <Copy size={14} />}
            </Button>
          </div>
        </div>
        <Button variant="outline" size="sm">Régénérer la clé</Button>
      </CardContent>
    </Card>
  )
}
