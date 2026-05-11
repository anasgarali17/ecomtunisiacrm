import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mail, Shield, Check, ChevronDown, Loader2, AlertCircle, Search, RefreshCw, Globe } from 'lucide-react'
import { useI18n } from '@/context/i18n-context'
import { useAuth, type UserRole } from '@/context/auth-context'
import { useData } from '@/context/data-context'
import { supabase, hasSupabase } from '@/lib/supabase'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { initials, timeAgo } from '@/lib/utils'

interface ProfileRow {
  id: string
  email: string
  full_name: string | null
  role: UserRole
  page_ids: string[]
  created_at: string
  updated_at: string
}

const ROLE_OPTIONS: { value: UserRole; label: string; tone: 'purple' | 'blue' | 'emerald' }[] = [
  { value: 'admin',   label: 'Admin',   tone: 'purple'  },
  { value: 'manager', label: 'Manager', tone: 'blue'    },
  { value: 'agent',   label: 'Agent',   tone: 'emerald' },
]

const ROLE_TONE: Record<UserRole, 'purple' | 'blue' | 'emerald'> = {
  admin: 'purple', manager: 'blue', agent: 'emerald',
}
const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin', manager: 'Manager', agent: 'Agent',
}

export default function UsersPage() {
  const { t } = useI18n()
  const { user: me, isAdmin } = useAuth()
  const { pages } = useData()

  const [rows, setRows] = useState<ProfileRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const load = async () => {
    if (!hasSupabase) {
      setLoading(false)
      setError('Supabase non configuré.')
      return
    }
    setLoading(true)
    setError(null)
    const { data, error } = await supabase!
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setRows((data ?? []) as ProfileRow[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  // Realtime: pick up role/page changes by any admin
  useEffect(() => {
    if (!hasSupabase) return
    const ch = supabase!
      .channel('profiles-admin-list')
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'profiles' }, () => void load())
      .subscribe()
    return () => { supabase!.removeChannel(ch) }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) =>
      (r.email ?? '').toLowerCase().includes(q) ||
      (r.full_name ?? '').toLowerCase().includes(q),
    )
  }, [rows, query])

  const counts = {
    total: rows.length,
    admins: rows.filter((r) => r.role === 'admin').length,
    managers: rows.filter((r) => r.role === 'manager').length,
    agents: rows.filter((r) => r.role === 'agent').length,
  }

  const updateRow = async (id: string, patch: Partial<Pick<ProfileRow, 'role' | 'page_ids'>>) => {
    if (!hasSupabase) return
    const before = rows.find((r) => r.id === id)
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r))
    const { error } = await supabase!.from('profiles').update(patch).eq('id', id)
    if (error) {
      setError(`Échec de la mise à jour : ${error.message}`)
      if (before) setRows((prev) => prev.map((r) => r.id === id ? before : r))
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('users.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdmin
              ? 'Gérez les rôles et les accès par page Facebook.'
              : 'Gérez vos agents et leurs accès à vos pages.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={13} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher…"
              className="pl-8 h-9 w-56"
            />
          </div>
          <Button variant="ghost" size="icon" onClick={() => void load()} aria-label="Recharger">
            <RefreshCw size={14} strokeWidth={1.75} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {isAdmin ? (
          <>
            <StatCard tone="blue"    label="Total utilisateurs" value={counts.total} />
            <StatCard tone="purple"  label="Admins"             value={counts.admins} />
            <StatCard tone="emerald" label="Managers"           value={counts.managers} />
          </>
        ) : (
          <>
            <StatCard tone="emerald" label="Mes agents"  value={counts.agents} />
            <StatCard tone="blue"    label="Mes pages"   value={pages.length} />
            <StatCard tone="purple"  label="Mon équipe"  value={counts.total} />
          </>
        )}
      </div>

      {error && (
        <div
          className="rounded-lg p-3 flex items-start gap-2 text-xs"
          style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}
        >
          <AlertCircle size={14} strokeWidth={2} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {['Membre', 'Rôle', 'Pages accessibles', 'Inscrit', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-muted-foreground">
                  <Loader2 size={16} strokeWidth={1.75} className="inline-block animate-spin mr-2" />
                  Chargement…
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-muted-foreground">
                  Aucun utilisateur.
                </td></tr>
              ) : filtered.map((r, i) => (
                <tr
                  key={r.id}
                  className={`hover:bg-[var(--surface-2)] transition-colors ${i === filtered.length - 1 ? '' : 'border-b border-[var(--border)]'}`}
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center justify-center text-[12px] font-semibold text-foreground shrink-0"
                        style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
                      >
                        {initials(r.full_name ?? r.email)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate flex items-center gap-2">
                          {r.full_name ?? r.email.split('@')[0]}
                          {r.id === me?.id && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
                              vous
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Mail size={11} /> {r.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <RoleSelect
                      value={r.role}
                      disabled={r.id === me?.id || !isAdmin}
                      onChange={(role) => void updateRow(r.id, { role })}
                    />
                  </td>
                  <td className="px-5 py-4">
                    {r.role === 'admin' ? (
                      <Badge tone="purple"><Shield size={10} /> Toutes les pages</Badge>
                    ) : (
                      <PagesMultiSelect
                        allPages={pages}
                        value={r.page_ids}
                        onChange={(page_ids) => void updateRow(r.id, { page_ids })}
                      />
                    )}
                  </td>
                  <td className="px-5 py-4 text-xs text-muted-foreground tabular">{timeAgo(r.created_at)}</td>
                  <td className="px-5 py-4"></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-[11px] text-muted-foreground">
        {isAdmin
          ? <>Les nouveaux utilisateurs sont créés via la page <strong>Inscription</strong> avec le rôle <em>Agent</em> et aucune page. Donnez-leur les accès depuis cette table.</>
          : <>Vous voyez ici les agents assignés à au moins une de vos pages. Pour ajouter un agent à votre équipe, attribuez-lui l’accès à l’une de vos pages.</>}
      </p>
    </div>
  )
}

function StatCard({ tone, label, value }: { tone: 'blue' | 'emerald' | 'purple'; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium">{label}</div>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="text-[28px] font-semibold tabular text-foreground">{value}</span>
        </div>
        <div className="mt-3 h-1 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
          <div className="h-full" style={{ width: '60%', background: `var(--${tone}-fg)` }} />
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * Track the on-screen rect of `anchor`, updated on scroll/resize.
 * Used to position portaled dropdowns so they aren't clipped by table overflow.
 */
function useAnchorRect(anchor: HTMLElement | null, active: boolean) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    if (!anchor || !active) return
    const update = () => setRect(anchor.getBoundingClientRect())
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [anchor, active])
  return rect
}

function RoleSelect({
  value, onChange, disabled,
}: { value: UserRole; onChange: (r: UserRole) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const current = ROLE_OPTIONS.find((o) => o.value === value) ?? ROLE_OPTIONS[2]
  const rect = useAnchorRect(btnRef.current, open)

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t)) return
      if (menuRef.current?.contains(t)) return
      setOpen(false)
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
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => !disabled && setOpen((o) => !o)}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 h-7 pl-2 pr-2 rounded-md text-[11px] font-semibold transition-colors hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
        style={{
          border: '1px solid var(--border)',
          background: `var(--${current.tone}-bg, var(--surface-2))`,
          color: `var(--${current.tone}-fg, var(--text-secondary))`,
        }}
        title={disabled ? 'Vous ne pouvez pas modifier votre propre rôle' : 'Modifier le rôle'}
      >
        <Shield size={11} strokeWidth={2} />
        <span>{ROLE_LABEL[value]}</span>
        {!disabled && <ChevronDown size={11} strokeWidth={2} />}
      </button>

      {open && !disabled && rect && createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="rounded-lg border shadow-lg overflow-hidden"
          style={{
            position: 'fixed',
            left: rect.left,
            top: rect.bottom + 4,
            width: 144,
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            zIndex: 9999,
          }}
        >
          {ROLE_OPTIONS.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                role="menuitemradio"
                aria-checked={active}
                onClick={() => { onChange(opt.value); setOpen(false) }}
                className="w-full flex items-center justify-between gap-2 px-3 h-8 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                style={{
                  color: active ? `var(--${opt.tone}-fg)` : 'var(--text-secondary)',
                  background: active ? `var(--${opt.tone}-bg)` : 'transparent',
                }}
              >
                <span className="font-medium">{opt.label}</span>
                {active && <Check size={12} strokeWidth={2.4} />}
              </button>
            )
          })}
        </div>,
        document.body,
      )}
    </>
  )
}

function PagesMultiSelect({
  allPages, value, onChange,
}: {
  allPages: { id: string; name: string }[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const selected = new Set(value)
  const rect = useAnchorRect(btnRef.current, open)

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t)) return
      if (menuRef.current?.contains(t)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id); else next.add(id)
    onChange(Array.from(next))
  }

  const label = (() => {
    if (selected.size === 0) return 'Aucune page'
    if (selected.size === allPages.length && allPages.length > 0) return 'Toutes les pages'
    if (selected.size === 1) {
      const only = allPages.find((p) => selected.has(p.id))
      return only?.name ?? '1 page'
    }
    return `${selected.size} pages`
  })()

  const empty = selected.size === 0

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 h-7 pl-2 pr-2 rounded-md text-[11px] font-semibold transition-colors hover:opacity-90 max-w-[220px]"
        style={{
          border: `1px solid ${empty ? 'var(--rose-fg)' : 'var(--border)'}`,
          background: empty ? 'var(--rose-bg)' : 'var(--surface-2)',
          color: empty ? 'var(--rose-fg)' : 'var(--text-secondary)',
        }}
        title="Modifier les pages accessibles"
      >
        <Globe size={11} strokeWidth={2} />
        <span className="truncate">{label}</span>
        <ChevronDown size={11} strokeWidth={2} className="shrink-0" />
      </button>

      {open && rect && createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="rounded-lg border shadow-lg overflow-hidden"
          style={{
            position: 'fixed',
            left: rect.left,
            top: rect.bottom + 4,
            width: 256,
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            zIndex: 9999,
          }}
        >
          <div className="flex items-center justify-between px-3 pt-2 pb-1">
            <span className="text-[10px] uppercase tracking-wide font-semibold text-muted-foreground">
              Pages accessibles
            </span>
            <button
              type="button"
              onClick={() => onChange(selected.size === allPages.length ? [] : allPages.map((p) => p.id))}
              className="text-[10px] font-medium hover:underline"
              style={{ color: 'var(--brand)' }}
            >
              {selected.size === allPages.length ? 'Tout désélectionner' : 'Tout sélectionner'}
            </button>
          </div>
          <div className="max-h-[260px] overflow-y-auto border-t border-[var(--border)]">
            {allPages.length === 0 ? (
              <div className="px-3 py-6 text-center text-[11px] text-muted-foreground">
                Aucune page connectée.
              </div>
            ) : allPages.map((p) => {
              const active = selected.has(p.id)
              return (
                <button
                  key={p.id}
                  role="menuitemcheckbox"
                  aria-checked={active}
                  onClick={() => toggle(p.id)}
                  className="w-full flex items-center justify-between gap-2 px-3 h-9 text-[12px] transition-colors hover:bg-[var(--surface-2)]"
                  style={{
                    color: active ? 'var(--brand)' : 'var(--text-secondary)',
                    background: active ? 'var(--brand-soft)' : 'transparent',
                  }}
                  title={p.name}
                >
                  <span className="font-medium truncate">{p.name}</span>
                  {active && <Check size={12} strokeWidth={2.4} className="shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
