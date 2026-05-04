import { useEffect, useMemo, useState } from 'react'
import {
  Database as DbIcon, Table2, Search, RefreshCw, Download,
  MessageSquare, ShoppingCart, Inbox, FileText, Brain, AlertCircle, Lock,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'

interface TableMeta {
  name: string
  type: 'data' | 'system' | 'vector'
  desc: string
  icon: any
}

const TABLE_HINTS: Record<string, { type: 'data' | 'system' | 'vector'; desc: string; icon: any }> = {
  ai_conversations:   { type: 'data',   icon: MessageSquare, desc: 'Conversations Messenger (JSONB)' },
  customer_orders:    { type: 'data',   icon: ShoppingCart,  desc: 'Commandes clients' },
  message_buffer:     { type: 'system', icon: Inbox,         desc: 'Buffer des messages entrants' },
  order_extractions:  { type: 'data',   icon: FileText,      desc: 'Données extraites par l\'IA' },
  products:           { type: 'data',   icon: ShoppingCart,  desc: 'Catalogue produits' },
  rag:                { type: 'vector', icon: Brain,         desc: 'Vecteurs RAG (embeddings)' },
  ragtunisian:        { type: 'vector', icon: Brain,         desc: 'RAG spécifique Tunisie' },
}

const FALLBACK_TABLES: TableMeta[] = Object.entries(TABLE_HINTS).map(([name, h]) => ({ name, ...h }))

function classify(name: string): TableMeta {
  const hint = TABLE_HINTS[name]
  if (hint) return { name, ...hint }
  if (/rag|embed|vector/i.test(name)) return { name, type: 'vector', icon: Brain,    desc: 'Table vecteurs / embeddings' }
  if (/buffer|queue|log|cache/i.test(name)) return { name, type: 'system', icon: Inbox, desc: 'Table système' }
  return { name, type: 'data', icon: Table2, desc: 'Table de données' }
}

const TYPE_TONE: Record<TableMeta['type'], 'blue' | 'amber' | 'purple'> = {
  data: 'blue', system: 'amber', vector: 'purple',
}

interface ColInfo { col: string; type: string }

function inferType(v: unknown): string {
  if (v === null || v === undefined) return 'unknown'
  if (Array.isArray(v)) return 'array'
  if (typeof v === 'boolean') return 'bool'
  if (typeof v === 'number') return 'numeric'
  if (typeof v === 'object') return 'jsonb'
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return 'timestamptz'
    if (/^[0-9a-f-]{36}$/i.test(v)) return 'uuid'
    return 'text'
  }
  return typeof v
}

function inferSchema(rows: any[]): ColInfo[] {
  const cols = new Map<string, string>()
  for (const r of rows) {
    if (r && typeof r === 'object') {
      for (const [k, v] of Object.entries(r)) {
        const existing = cols.get(k)
        const inferred = inferType(v)
        if (!existing || existing === 'unknown') cols.set(k, inferred)
      }
    }
  }
  return [...cols.entries()].map(([col, type]) => ({ col, type }))
}

const COL_TYPE_TONE: Record<string, 'blue' | 'emerald' | 'amber' | 'purple' | 'rose'> = {
  text:        'blue',
  numeric:     'emerald',
  bool:        'emerald',
  jsonb:       'purple',
  array:       'rose',
  timestamptz: 'amber',
  uuid:        'purple',
  unknown:     'rose',
}

interface TableState {
  count: number | null
  rows: any[]
  schema: ColInfo[]
  loading: boolean
  error: string | null
}

const initialState: TableState = { count: null, rows: [], schema: [], loading: false, error: null }

export default function DatabasePage() {
  const [tables, setTables] = useState<TableMeta[]>(FALLBACK_TABLES)
  const [activeName, setActiveName] = useState(FALLBACK_TABLES[0].name)
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [tableState, setTableState] = useState<Record<string, TableState>>({})
  const [query, setQuery] = useState('')
  const [discoveryError, setDiscoveryError] = useState<string | null>(null)

  const active = tables.find((t) => t.name === activeName) ?? tables[0]
  const state = tableState[active.name] ?? initialState

  // On mount: discover tables, then load counts
  useEffect(() => { void discover() }, [])
  // Load active table data when selection changes (and not yet loaded)
  useEffect(() => {
    if (!tableState[active.name] || tableState[active.name].rows.length === 0) {
      void loadTable(active.name)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.name])

  async function discover() {
    if (!hasSupabase) return
    try {
      const { data, error } = await supabase!
        .from('app_tables')
        .select('table_name')
      if (error || !data) {
        setDiscoveryError(error?.message ?? 'Découverte indisponible')
        await loadCounts(FALLBACK_TABLES)
        return
      }
      const names = (data as any[]).map((r) => r.table_name as string).sort()
      const discovered = names.map(classify)
      setTables(discovered)
      if (!discovered.find((t) => t.name === activeName) && discovered[0]) {
        setActiveName(discovered[0].name)
      }
      await loadCounts(discovered)
    } catch (e: any) {
      setDiscoveryError(e?.message ?? String(e))
      await loadCounts(FALLBACK_TABLES)
    }
  }

  async function loadCounts(list: TableMeta[]) {
    if (!hasSupabase) return
    const cR: Record<string, number | null> = {}
    const eR: Record<string, string | null> = {}
    await Promise.all(list.map(async (t) => {
      try {
        const { count, error } = await supabase!.from(t.name).select('*', { count: 'exact', head: true })
        if (error) eR[t.name] = error.message
        else cR[t.name] = count ?? 0
      } catch (e: any) {
        eR[t.name] = e?.message ?? String(e)
      }
    }))
    setCounts(cR)
    setErrors(eR)
  }

  async function loadTable(name: string) {
    if (!hasSupabase) return
    setTableState((prev) => ({ ...prev, [name]: { ...(prev[name] ?? initialState), loading: true, error: null } }))
    try {
      const { data, error, count } = await supabase!
        .from(name)
        .select('*', { count: 'exact' })
        .limit(50)
      if (error) {
        setTableState((prev) => ({
          ...prev,
          [name]: { count: null, rows: [], schema: [], loading: false, error: error.message },
        }))
        return
      }
      const rows = data ?? []
      setTableState((prev) => ({
        ...prev,
        [name]: { count: count ?? rows.length, rows, schema: inferSchema(rows), loading: false, error: null },
      }))
    } catch (e: any) {
      setTableState((prev) => ({
        ...prev,
        [name]: { count: null, rows: [], schema: [], loading: false, error: e?.message ?? String(e) },
      }))
    }
  }

  const visibleRows = useMemo(() => {
    if (!query.trim()) return state.rows
    const q = query.toLowerCase()
    return state.rows.filter((row) =>
      Object.values(row).some((v) => {
        if (v == null) return false
        if (typeof v === 'object') return JSON.stringify(v).toLowerCase().includes(q)
        return String(v).toLowerCase().includes(q)
      }),
    )
  }, [state.rows, query])

  function exportCsv() {
    if (state.rows.length === 0) return
    const cols = state.schema.map((c) => c.col)
    const head = cols.join(',')
    const body = state.rows.map((r) =>
      cols.map((c) => {
        const v = r[c]
        if (v == null) return ''
        const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
        return `"${s.replace(/"/g, '""')}"`
      }).join(','),
    ).join('\n')
    const blob = new Blob([head + '\n' + body], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${active.name}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Database</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {hasSupabase
              ? 'Tables Supabase en lecture seule.'
              : 'Supabase non configuré — ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" size="sm"
            onClick={() => { void discover(); void loadTable(active.name) }}
            disabled={!hasSupabase || state.loading}
          >
            <RefreshCw size={14} strokeWidth={1.75} className={state.loading ? 'animate-spin' : ''} />
            Rafraîchir
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={exportCsv}
            disabled={state.rows.length === 0}
          >
            <Download size={14} strokeWidth={1.75} />
            Export CSV
          </Button>
        </div>
      </div>

      {!hasSupabase && (
        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle size={16} className="text-[var(--danger)] mt-0.5 shrink-0" />
            <div className="text-sm text-foreground">
              Aucun client Supabase. Créez <span className="font-mono text-xs">.env</span> avec{' '}
              <span className="font-mono text-xs">VITE_SUPABASE_URL</span> et{' '}
              <span className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</span>, puis relancez le serveur.
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-6">
        {/* Sidebar */}
        <Card>
          <CardContent className="p-3">
            <div className="px-2 py-1.5 flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
              <DbIcon size={12} /> Tables ({tables.length})
            </div>
            {discoveryError && (
              <div className="px-2 py-1.5 text-[10px] text-[var(--rose-fg)]" title={discoveryError}>
                Découverte auto indisponible — liste de secours.
              </div>
            )}
            <ul className="space-y-0.5 mt-1">
              {tables.map((t) => {
                const Icon = t.icon
                const isActive = t.name === activeName
                const count = counts[t.name]
                const hasError = !!errors[t.name]
                return (
                  <li key={t.name}>
                    <button
                      onClick={() => setActiveName(t.name)}
                      className={cn(
                        'w-full flex items-start gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors',
                        isActive
                          ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                          : 'text-foreground hover:bg-[var(--surface-2)]',
                      )}
                    >
                      <Icon size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs truncate">{t.name}</span>
                          {hasError ? (
                            <Lock size={11} className="text-[var(--danger)] shrink-0" />
                          ) : (
                            <span className="text-[10px] text-muted-foreground tabular shrink-0">
                              {count == null ? '…' : count.toLocaleString('fr-FR').replace(/,/g, ' ')}
                            </span>
                          )}
                        </div>
                        <div className={cn('text-[10px] truncate mt-0.5', isActive ? 'text-[var(--brand)]/70' : 'text-muted-foreground')}>
                          {t.desc}
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>

        {/* Detail */}
        <div className="space-y-4 min-w-0">
          {/* Header */}
          <Card>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground font-mono">{active.name}</span>
                    <Badge tone={TYPE_TONE[active.type]}>{active.type}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">{active.desc}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Lignes</div>
                  <div className="text-[20px] font-semibold tabular text-foreground">
                    {state.count == null ? '—' : state.count.toLocaleString('fr-FR').replace(/,/g, ' ')}
                  </div>
                </div>
              </div>

              {state.error && (
                <div className="mt-3 rounded-md border border-[var(--rose-bg)] bg-[var(--rose-bg)] px-3 py-2 flex items-start gap-2">
                  <Lock size={13} className="text-[var(--rose-fg)] mt-0.5 shrink-0" />
                  <div className="text-xs text-[var(--rose-fg)]">
                    <span className="font-semibold">Accès refusé : </span>
                    <span className="font-mono">{state.error}</span>
                  </div>
                </div>
              )}

              {state.schema.length > 0 && (
                <div className="mt-4">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold mb-2">
                    Schéma ({state.schema.length} colonnes inférées)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.schema.map((c) => (
                      <div
                        key={c.col}
                        className="flex items-center gap-2 rounded-md border border-[var(--border)] px-2 py-1 text-[11px]"
                      >
                        <span className="font-mono text-foreground">{c.col}</span>
                        <Badge tone={COL_TYPE_TONE[c.type] ?? 'blue'} className="text-[10px] py-0 h-[16px]">{c.type}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Rows */}
          <Card>
            <CardContent className="p-4">
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
                <Input
                  placeholder={`Rechercher dans ${active.name}…`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9"
                  disabled={state.rows.length === 0}
                />
              </div>

              {state.loading ? (
                <div className="py-12 text-center text-sm text-muted-foreground">Chargement…</div>
              ) : state.error ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Cette table est inaccessible avec votre clé anonyme (RLS).
                </div>
              ) : state.rows.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">Aucune ligne.</div>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-md border border-[var(--border)]">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                          {state.schema.map((c) => (
                            <th
                              key={c.col}
                              className="px-3 py-2 text-left text-[10px] font-mono font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
                            >
                              {c.col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRows.map((row, i) => (
                          <tr
                            key={i}
                            className={i === visibleRows.length - 1 ? '' : 'border-b border-[var(--border)]'}
                          >
                            {state.schema.map((c) => (
                              <td key={c.col} className="px-3 py-2 text-xs font-mono whitespace-nowrap max-w-[280px]">
                                {renderCell(row[c.col], c.type)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-2 px-1">
                    {visibleRows.length} affichées · {state.count} au total
                    {state.count != null && state.count > state.rows.length && (
                      <span> · limite de {state.rows.length} appliquée</span>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function renderCell(v: unknown, type: string): React.ReactNode {
  if (v == null) return <span className="text-muted-foreground">null</span>
  if (typeof v === 'boolean') {
    return <Badge tone={v ? 'emerald' : 'rose'} className="text-[10px] py-0 h-[16px]">{String(v)}</Badge>
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return <span className="text-muted-foreground">[]</span>
    return <span className="text-foreground" title={JSON.stringify(v)}>[{v.length} items]</span>
  }
  if (typeof v === 'object') {
    const json = JSON.stringify(v)
    return (
      <span className="text-[var(--purple-fg)] truncate inline-block max-w-[260px] align-middle" title={json}>
        {'{ '}{Object.keys(v as any).slice(0, 3).join(', ')}{Object.keys(v as any).length > 3 ? '…' : ''}{' }'}
      </span>
    )
  }
  if (type === 'timestamptz' && typeof v === 'string') {
    return <span className="text-foreground tabular">{new Date(v).toLocaleString('fr-FR')}</span>
  }
  if (type === 'uuid') {
    return <span className="text-muted-foreground" title={String(v)}>{String(v).slice(0, 8)}…</span>
  }
  const s = String(v)
  if (s.length > 80) return <span className="text-foreground truncate inline-block max-w-[260px] align-middle" title={s}>{s.slice(0, 80)}…</span>
  return <span className="text-foreground">{s}</span>
}
