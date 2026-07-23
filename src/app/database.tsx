import { useEffect, useMemo, useState } from 'react'
import {
  Database as DbIcon, Table2, Search, RefreshCw, Download,
  MessageSquare, ShoppingCart, Inbox, FileText, Brain, AlertCircle, Lock,
  X, ChevronRight, Bot, User, Sparkles, Copy, Check, SlidersHorizontal,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Avatar as UiAvatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'

interface TableMeta {
  name: string
  type: 'data' | 'system' | 'vector'
  desc: string
  icon: any
}

const TABLE_HINTS: Record<string, { type: 'data' | 'system' | 'vector'; desc: string; icon: any }> = {
  ai_conversations:   { type: 'data',   icon: MessageSquare, desc: 'Messenger conversations (JSONB)' },
  customer_orders:    { type: 'data',   icon: ShoppingCart,  desc: 'Customer orders' },
  message_buffer:     { type: 'system', icon: Inbox,         desc: 'Inbound message buffer' },
  order_extractions:  { type: 'data',   icon: FileText,      desc: 'AI-extracted order data' },
  products:           { type: 'data',   icon: ShoppingCart,  desc: 'Product catalog (per page)' },
  escalated_psids:    { type: 'data',   icon: FileText,      desc: 'Escalated customers + reason' },
  messenger_users:    { type: 'system', icon: MessageSquare, desc: 'Resolved customer names' },
  rag:                { type: 'vector', icon: Brain,         desc: 'RAG embeddings' },
  ragtunisian:        { type: 'vector', icon: Brain,         desc: 'Tunisia-specific RAG' },
}

const FALLBACK_TABLES: TableMeta[] = Object.entries(TABLE_HINTS).map(([name, h]) => ({ name, ...h }))

function classify(name: string): TableMeta {
  const hint = TABLE_HINTS[name]
  if (hint) return { name, ...hint }
  if (/rag|embed|vector/i.test(name)) return { name, type: 'vector', icon: Brain,    desc: 'Vector / embedding table' }
  if (/buffer|queue|log|cache/i.test(name)) return { name, type: 'system', icon: Inbox, desc: 'System table' }
  return { name, type: 'data', icon: Table2, desc: 'Data table' }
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

// Friendly, human-readable type + column labels so the grid reads like a
// product, not a raw SQL dump.
const TYPE_LABEL: Record<string, string> = {
  text: 'text', numeric: 'number', bool: 'yes/no', jsonb: 'JSON',
  array: 'list', timestamptz: 'date', uuid: 'ID', unknown: '—',
}

const COL_LABELS: Record<string, string> = {
  psid: 'PSID', id: 'ID', page_id: 'Page ID', chatbot_id: 'Chatbot ID',
  product_id: 'Product ID', owner_fb_user_id: 'FB owner', ref_code: 'Ref code',
  created_at: 'Created', updated_at: 'Updated', order_date: 'Order date',
  escalated_at: 'Escalated', name_fetched_at: 'Name fetched', last_seen_at: 'Last seen',
  first_seen_at: 'First seen', profile_pic: 'Profile pic', last_message: 'Last message',
  customer_name: 'Customer', first_name: 'First name', last_name: 'Last name',
  confirmation_status: 'Status', in_stock: 'In stock', original_price: 'Original price',
  chunk_index: 'Chunk', product_name: 'Product', image_url: 'Image', system_prompt: 'System prompt',
}
function humanizeCol(name: string): string {
  return COL_LABELS[name] ?? name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

// Arabic content must render sans-serif + right-to-left, never cramped monospace.
const ARABIC_RE = /[؀-ۿݐ-ݿ]/
const isArabic = (s: string) => ARABIC_RE.test(s)

interface TableState {
  count: number | null
  rows: any[]
  schema: ColInfo[]
  loading: boolean
  error: string | null
}

const initialState: TableState = { count: null, rows: [], schema: [], loading: false, error: null }

// ── Conversation preview helpers ─────────────────────────────────
const normalizeSender = (raw: unknown): 'customer' | 'assistant' | 'agent' | 'system' => {
  const v = String(raw ?? '').trim().toLowerCase()
  if (!v) return 'assistant'
  if (['customer', 'user', 'human', 'client', 'visitor', 'guest', 'me'].includes(v)) return 'customer'
  if (['agent', 'human_agent', 'staff', 'support', 'operator'].includes(v)) return 'agent'
  if (['system', 'sys', 'event', 'notice'].includes(v)) return 'system'
  return 'assistant'
}

interface ChatMessage {
  sender: 'customer' | 'assistant' | 'agent' | 'system'
  text: string
  timestamp?: string
  intent?: string
}

function extractMessages(row: any): ChatMessage[] | null {
  if (!row || typeof row !== 'object') return null
  const arr = Array.isArray(row.conversation) ? row.conversation
            : Array.isArray(row.messages)     ? row.messages
            : Array.isArray(row.history)      ? row.history
            : null
  if (!arr) return null
  return arr.map((m: any) => ({
    sender: normalizeSender(m?.sender ?? m?.role ?? m?.from ?? m?.author ?? m?.type),
    text: String(m?.message ?? m?.content ?? m?.text ?? ''),
    timestamp: m?.timestamp ?? m?.created_at,
    intent: m?.intent,
  }))
}

export default function DatabasePage() {
  const [tables, setTables] = useState<TableMeta[]>(FALLBACK_TABLES)
  const [activeName, setActiveName] = useState(FALLBACK_TABLES[0].name)
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [tableState, setTableState] = useState<Record<string, TableState>>({})
  const [query, setQuery] = useState('')
  const [discoveryError, setDiscoveryError] = useState<string | null>(null)
  const [selectedRow, setSelectedRow] = useState<any | null>(null)
  const [hiddenCols, setHiddenCols] = useState<Record<string, Set<string>>>({})

  const active = tables.find((t) => t.name === activeName) ?? tables[0]
  const state = tableState[active.name] ?? initialState
  const hiddenForActive = hiddenCols[active.name] ?? new Set<string>()

  useEffect(() => { void discover() }, [])
  useEffect(() => {
    if (!tableState[active.name] || tableState[active.name].rows.length === 0) {
      void loadTable(active.name)
    }
    setSelectedRow(null)
    setQuery('')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.name])

  function toggleCol(col: string) {
    setHiddenCols((prev) => {
      const next = new Set(prev[active.name] ?? [])
      if (next.has(col)) next.delete(col)
      else next.add(col)
      return { ...prev, [active.name]: next }
    })
  }

  // Esc closes the drawer
  useEffect(() => {
    if (!selectedRow) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelectedRow(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedRow])

  async function discover() {
    if (!hasSupabase) return
    try {
      const { data, error } = await supabase!.from('app_tables').select('table_name')
      if (error || !data) {
        setDiscoveryError(error?.message ?? 'Discovery unavailable')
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

  const totalRows = useMemo(
    () => Object.values(counts).reduce<number>((s, c) => s + (c ?? 0), 0),
    [counts],
  )
  const accessibleCount = useMemo(
    () => tables.filter((t) => !errors[t.name]).length,
    [tables, errors],
  )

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
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-6 fade-up">
      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden rounded-2xl border border-border"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--brand) 8%, var(--surface)) 0%, var(--surface) 60%)',
        }}
      >
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--brand) 0%, transparent 70%)' }}
        />
        <div className="relative px-6 sm:px-8 py-7 sm:py-9 flex items-end justify-between gap-6 flex-wrap">
          <div className="space-y-3 min-w-0">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Sparkles size={11} strokeWidth={2.2} />
              Read-only · Supabase
            </span>
            <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight text-foreground leading-tight">
              Database explorer
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              {hasSupabase
                ? 'Browse every Supabase table powering your chatbots. Click a row to inspect, or open conversations as full chat threads.'
                : 'Supabase is not configured — add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to connect your tables.'}
            </p>

            <div className="flex items-center gap-5 pt-2">
              <Stat icon={Table2}        label="Tables"     value={tables.length} />
              <Divider />
              <Stat icon={DbIcon}        label="Rows total" value={totalRows.toLocaleString('en-US')} />
              <Divider />
              <Stat icon={Lock}          label="Accessible" value={`${accessibleCount}/${tables.length}`} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline" size="sm"
              onClick={() => { void discover(); void loadTable(active.name) }}
              disabled={!hasSupabase || state.loading}
            >
              <RefreshCw size={14} strokeWidth={1.75} className={state.loading ? 'animate-spin' : ''} />
              Refresh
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
      </section>

      {!hasSupabase && (
        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle size={16} className="text-[var(--danger)] mt-0.5 shrink-0" />
            <div className="text-sm text-foreground">
              No Supabase client. Create a <span className="font-mono text-xs">.env</span> with{' '}
              <span className="font-mono text-xs">VITE_SUPABASE_URL</span> and{' '}
              <span className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</span>, then restart the dev server.
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6">
        {/* ── Sidebar / Tables list ─────────────────────────────── */}
        <Card className="lg:sticky lg:top-[72px] self-start">
          <CardContent className="p-3">
            <div className="px-2 py-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
                <DbIcon size={12} /> Tables
              </span>
              <span className="text-[10px] tabular text-muted-foreground">{tables.length}</span>
            </div>
            {discoveryError && (
              <div className="px-2 py-1.5 text-[10px] text-[var(--rose-fg)]" title={discoveryError}>
                Auto-discovery unavailable — fallback list shown.
              </div>
            )}
            <ul className="space-y-1 mt-1">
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
                        'group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all',
                        isActive
                          ? 'shadow-sm'
                          : 'hover:bg-[var(--surface-2)]',
                      )}
                      style={isActive ? { background: 'var(--brand-soft)' } : undefined}
                    >
                      <span
                        className="inline-flex items-center justify-center shrink-0"
                        style={{
                          width: 28, height: 28, borderRadius: 8,
                          background: isActive ? 'var(--brand)' : 'var(--surface-2)',
                          color: isActive ? '#fff' : 'var(--text-secondary)',
                        }}
                      >
                        <Icon size={14} strokeWidth={2} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono text-[12px] truncate font-medium"
                            style={{ color: isActive ? 'var(--brand)' : 'var(--text-primary)' }}
                          >
                            {t.name}
                          </span>
                          {hasError ? (
                            <Lock size={11} className="text-[var(--danger)] shrink-0" />
                          ) : (
                            <span
                              className="text-[10px] tabular shrink-0 font-semibold rounded px-1.5 py-0.5"
                              style={{
                                background: isActive ? 'rgba(255,255,255,0.5)' : 'var(--surface-2)',
                                color: isActive ? 'var(--brand)' : 'var(--text-muted)',
                              }}
                            >
                              {count == null ? '…' : count.toLocaleString('en-US')}
                            </span>
                          )}
                        </div>
                        <div
                          className="text-[10px] truncate mt-0.5"
                          style={{ color: isActive ? 'color-mix(in srgb, var(--brand) 70%, transparent)' : 'var(--text-muted)' }}
                        >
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

        {/* ── Detail ───────────────────────────────────────────── */}
        <div className="space-y-4 min-w-0">
          {/* Header card */}
          <Card>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] font-semibold text-foreground font-mono">{active.name}</span>
                    <Badge tone={TYPE_TONE[active.type]}>{active.type}</Badge>
                    {active.name === 'ai_conversations' && (
                      <Badge tone="purple" className="text-[10px]">
                        <MessageSquare size={9} strokeWidth={2.4} />
                        Click rows to view chat
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{active.desc}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Rows</div>
                  <div className="text-[24px] font-bold tabular text-foreground leading-none mt-1">
                    {state.count == null ? '—' : state.count.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {state.error && (
                <div
                  className="mt-4 rounded-lg px-3 py-2.5 flex items-start gap-2"
                  style={{ background: 'var(--rose-bg)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}
                >
                  <Lock size={13} className="text-[var(--rose-fg)] mt-0.5 shrink-0" />
                  <div className="text-xs text-[var(--rose-fg)]">
                    <span className="font-semibold">Access denied:</span>{' '}
                    <span className="font-mono">{state.error}</span>
                  </div>
                </div>
              )}

              {state.schema.length > 0 && (
                <div className="mt-4">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
                    Schema · {state.schema.length} columns
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.schema.map((c) => (
                      <div
                        key={c.col}
                        className="flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] transition-colors hover:bg-[var(--surface-2)]"
                        style={{ border: '1px solid var(--border)' }}
                      >
                        <span className="font-mono text-foreground">{c.col}</span>
                        <Badge tone={COL_TYPE_TONE[c.type] ?? 'blue'} className="text-[9px] py-0 h-[15px]">{c.type}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Rows card — Ruixen-style data table */}
          <Card>
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
                  <Input
                    placeholder={`Filter ${active.name}…`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="pl-9 h-9"
                    disabled={state.rows.length === 0}
                  />
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={state.schema.length === 0}
                      aria-label="Toggle columns"
                    >
                      <SlidersHorizontal size={13} strokeWidth={1.75} />
                      Columns
                      <span className="ml-0.5 inline-flex items-center justify-center text-[10px] font-bold tabular rounded px-1.5 py-0.5"
                        style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                        {state.schema.length - hiddenForActive.size}/{state.schema.length}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {state.schema.map((c) => (
                      <DropdownMenuCheckboxItem
                        key={c.col}
                        checked={!hiddenForActive.has(c.col)}
                        onCheckedChange={() => toggleCol(c.col)}
                        onSelect={(e) => e.preventDefault()}
                      >
                        <span className="font-mono text-[11px] truncate">{c.col}</span>
                        <span className="ml-auto text-[9px] text-muted-foreground font-mono">{c.type}</span>
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {state.loading ? (
                <div className="py-16 text-center">
                  <RefreshCw size={20} strokeWidth={1.75} className="animate-spin mx-auto mb-3 text-muted-foreground" />
                  <div className="text-sm text-muted-foreground">Loading rows…</div>
                </div>
              ) : state.error ? (
                <div className="py-14 text-center">
                  <div
                    className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                    style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}
                  >
                    <Lock size={20} strokeWidth={1.75} />
                  </div>
                  <div className="text-sm text-foreground font-medium">Locked by RLS</div>
                  <div className="text-xs text-muted-foreground mt-1">This table is not accessible with your anon key.</div>
                </div>
              ) : state.rows.length === 0 ? (
                <div className="py-14 text-center">
                  <div
                    className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                    style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}
                  >
                    <Inbox size={20} strokeWidth={1.75} />
                  </div>
                  <div className="text-sm text-foreground font-medium">No rows yet</div>
                  <div className="text-xs text-muted-foreground mt-1">This table is empty.</div>
                </div>
              ) : (
                <>
                  <div
                    className="rounded-xl overflow-hidden bg-background shadow-sm"
                    style={{ border: '1px solid var(--border)' }}
                  >
                    <Table>
                      <TableHeader>
                        <TableRow style={{ background: 'var(--surface-2)' }}>
                          {state.schema.filter((c) => !hiddenForActive.has(c.col)).map((c) => (
                            <TableHead key={c.col} className="whitespace-nowrap normal-case py-2.5">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[12.5px] font-semibold text-foreground tracking-normal">{humanizeCol(c.col)}</span>
                                <span className="text-[10px] font-normal text-text-muted lowercase tracking-normal">{c.col} · {TYPE_LABEL[c.type] ?? c.type}</span>
                              </div>
                            </TableHead>
                          ))}
                          {active.name === 'ai_conversations' && (
                            <TableHead className="w-[140px] normal-case text-[12.5px] font-semibold text-foreground">Participants</TableHead>
                          )}
                          <TableHead className="w-10" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleRows.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={state.schema.filter((c) => !hiddenForActive.has(c.col)).length + (active.name === 'ai_conversations' ? 2 : 1)}
                              className="text-center py-10 text-muted-foreground text-sm"
                            >
                              No results match your filter.
                            </TableCell>
                          </TableRow>
                        ) : (
                          visibleRows.map((row, i) => {
                            const isSelected = selectedRow === row
                            return (
                              <TableRow
                                key={i}
                                onClick={() => setSelectedRow(row)}
                                data-state={isSelected ? 'selected' : undefined}
                                className="group cursor-pointer"
                                style={
                                  !isSelected && i % 2 === 1
                                    ? { background: 'color-mix(in srgb, var(--surface-2) 30%, transparent)' }
                                    : undefined
                                }
                              >
                                {state.schema.filter((c) => !hiddenForActive.has(c.col)).map((c) => (
                                  <TableCell
                                    key={c.col}
                                    className="align-top py-3 px-4 max-w-[340px]"
                                  >
                                    {renderCell(row[c.col], c.type, c.col)}
                                  </TableCell>
                                ))}
                                {active.name === 'ai_conversations' && (
                                  <TableCell>
                                    <ParticipantsStack row={row} />
                                  </TableCell>
                                )}
                                <TableCell className="text-muted-foreground p-2 w-10">
                                  <ChevronRight size={14} strokeWidth={2} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </TableCell>
                              </TableRow>
                            )
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="text-[11px] text-muted-foreground px-1 flex items-center justify-between">
                    <span>
                      Showing <span className="font-semibold text-foreground tabular">{visibleRows.length}</span>
                      {' '}of <span className="tabular">{state.count}</span>
                      {state.count != null && state.count > state.rows.length && (
                        <span className="ml-1 opacity-70">· limit {state.rows.length}</span>
                      )}
                    </span>
                    <span className="text-muted-foreground/70 italic">Click any row to inspect</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Row drawer ───────────────────────────────────────── */}
      <RowDrawer
        row={selectedRow}
        tableName={active.name}
        onClose={() => setSelectedRow(null)}
      />
    </div>
  )
}

// ─── Subcomponents ───────────────────────────────────────────────

function ParticipantsStack({ row }: { row: any }) {
  const messages = extractMessages(row) ?? []
  const senders = new Set(messages.map((m) => m.sender))
  const customerName = (row?.customer_name && String(row.customer_name)) || (row?.psid ? `PSID ${String(row.psid).slice(0, 6)}…` : 'Customer')
  const participants: Array<{ key: string; label: string; sub: string; bg: string; Icon: any; initial: string }> = []
  if (senders.has('customer') || senders.size === 0) {
    participants.push({
      key: 'customer',
      label: customerName,
      sub: 'Customer',
      bg: 'linear-gradient(135deg, #28C76F, #5DD89A)',
      Icon: User,
      initial: customerName.trim()[0]?.toUpperCase() ?? 'C',
    })
  }
  if (senders.has('assistant') || senders.size === 0) {
    participants.push({
      key: 'bot',
      label: 'AI Assistant',
      sub: 'Bot',
      bg: 'linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 70%, white))',
      Icon: Bot,
      initial: 'AI',
    })
  }
  if (senders.has('agent')) {
    participants.push({
      key: 'agent',
      label: 'Human agent',
      sub: 'Agent',
      bg: 'linear-gradient(135deg, var(--warning), color-mix(in srgb, var(--warning) 70%, white))',
      Icon: User,
      initial: 'A',
    })
  }

  return (
    <TooltipProvider delayDuration={120}>
      <div className="flex -space-x-2">
        {participants.map((p) => {
          const Icon = p.Icon
          return (
            <Tooltip key={p.key}>
              <TooltipTrigger asChild>
                <UiAvatar
                  className="h-7 w-7 hover:z-10 transition-transform hover:scale-110"
                  style={{ boxShadow: '0 0 0 2px var(--surface)' }}
                >
                  <AvatarFallback
                    className="text-white"
                    style={{ background: p.bg }}
                  >
                    <Icon size={12} strokeWidth={2.2} />
                  </AvatarFallback>
                </UiAvatar>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-semibold">{p.label}</p>
                <p className="text-[10px] text-muted-foreground italic">{p.sub}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}
        {messages.length > 0 && (
          <span
            className="ml-3 inline-flex items-center gap-1 text-[10px] text-muted-foreground self-center pl-1"
            title={`${messages.length} message${messages.length !== 1 ? 's' : ''}`}
          >
            <MessageSquare size={10} strokeWidth={2} />
            {messages.length}
          </span>
        )}
      </div>
    </TooltipProvider>
  )
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: number | string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="inline-flex items-center justify-center shrink-0"
        style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--surface-2)', color: 'var(--brand)' }}
      >
        <Icon size={14} strokeWidth={2} />
      </span>
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</span>
        <span className="text-[15px] font-bold tabular text-foreground">{value}</span>
      </div>
    </div>
  )
}

function Divider() {
  return <span className="h-7 w-px" style={{ background: 'var(--border)' }} />
}

function RowDrawer({ row, tableName, onClose }: { row: any | null; tableName: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const messages = row ? extractMessages(row) : null
  const isConversation = !!messages && messages.length > 0

  const json = useMemo(() => row ? JSON.stringify(row, null, 2) : '', [row])

  function copyJson() {
    if (!json) return
    navigator.clipboard.writeText(json).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-40 transition-opacity duration-200',
          row ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        )}
        style={{ background: 'color-mix(in srgb, #000 35%, transparent)', backdropFilter: 'blur(2px)' }}
        aria-hidden
      />

      {/* Drawer panel */}
      <aside
        className={cn(
          'fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[560px] flex flex-col border-l border-border shadow-2xl',
          'transition-transform duration-300 ease-out',
          row ? 'translate-x-0' : 'translate-x-full',
        )}
        style={{ background: 'var(--surface)' }}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <header
          className="px-5 py-4 flex items-center justify-between border-b border-border"
          style={{ background: 'var(--surface)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center justify-center"
                style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--brand-soft)', color: 'var(--brand)' }}
              >
                {isConversation ? <MessageSquare size={14} strokeWidth={2} /> : <FileText size={14} strokeWidth={2} />}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isConversation ? 'Conversation' : 'Row preview'}
                </div>
                <div className="text-[13px] font-mono font-medium truncate text-foreground">{tableName}</div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={copyJson} aria-label="Copy JSON">
              {copied ? <Check size={13} strokeWidth={2.4} /> : <Copy size={13} strokeWidth={1.75} />}
              {copied ? 'Copied' : 'Copy JSON'}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center size-8 rounded-md hover:bg-[var(--surface-2)] text-muted-foreground"
              aria-label="Close"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {row && (isConversation ? <ConversationView row={row} messages={messages!} /> : <RowFields row={row} />)}
        </div>
      </aside>
    </>
  )
}

function ConversationView({ row, messages }: { row: any; messages: ChatMessage[] }) {
  const meta: Array<[string, string]> = []
  if (row.psid)       meta.push(['PSID', String(row.psid)])
  if (row.page_id)    meta.push(['Page', String(row.page_id)])
  if (row.status)     meta.push(['Status', String(row.status)])
  if (row.customer_name) meta.push(['Customer', String(row.customer_name)])
  if (row.updated_at) meta.push(['Updated', new Date(row.updated_at).toLocaleString('en-US')])

  return (
    <div className="space-y-5">
      {meta.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {meta.map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg px-3 py-2"
              style={{ background: 'var(--surface-2)' }}
            >
              <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
              <div className="text-[12px] font-mono mt-0.5 truncate text-foreground" title={value}>{value}</div>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            {messages.length} message{messages.length !== 1 ? 's' : ''}
          </span>
          <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
        </div>

        <div className="space-y-2.5">
          {messages.map((m, i) => {
            if (m.sender === 'system') {
              return (
                <div key={i} className="flex justify-center">
                  <span
                    className="text-[10px] px-2.5 py-1 rounded-full"
                    style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}
                  >
                    {m.text}
                  </span>
                </div>
              )
            }
            const isCustomer = m.sender === 'customer'
            const isAgent = m.sender === 'agent'
            return (
              <div key={i} className={cn('flex gap-2', isCustomer ? 'justify-start' : 'justify-end')}>
                {isCustomer && <Avatar role="customer" />}
                <div className="max-w-[78%]">
                  <div
                    className="px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap break-words"
                    style={{
                      background: isCustomer
                        ? 'var(--surface-2)'
                        : isAgent
                        ? 'color-mix(in srgb, var(--warning) 18%, var(--surface))'
                        : 'var(--brand)',
                      color: isCustomer ? 'var(--text-primary)' : isAgent ? 'var(--amber-fg)' : '#fff',
                      borderTopLeftRadius: isCustomer ? 6 : 16,
                      borderTopRightRadius: isCustomer ? 16 : 6,
                    }}
                  >
                    {m.text || <span className="opacity-60 italic">(empty)</span>}
                  </div>
                  <div className={cn('flex items-center gap-1.5 mt-1 text-[10px] text-muted-foreground', isCustomer ? '' : 'justify-end')}>
                    {m.timestamp && <span className="tabular">{new Date(m.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>}
                    {m.intent && <span className="font-mono opacity-80">· {m.intent}</span>}
                  </div>
                </div>
                {!isCustomer && <Avatar role={isAgent ? 'agent' : 'bot'} />}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Avatar({ role }: { role: 'customer' | 'bot' | 'agent' }) {
  const map = {
    customer: { Icon: User, bg: 'linear-gradient(135deg, #28C76F, #5DD89A)' },
    bot:      { Icon: Bot,  bg: 'linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 70%, white))' },
    agent:    { Icon: User, bg: 'linear-gradient(135deg, var(--warning), color-mix(in srgb, var(--warning) 70%, white))' },
  }[role]
  const Icon = map.Icon
  return (
    <div
      className="size-7 rounded-lg flex items-center justify-center shrink-0 self-end mb-5"
      style={{ background: map.bg }}
    >
      <Icon size={13} strokeWidth={2.2} className="text-white" />
    </div>
  )
}

function RowFields({ row }: { row: any }) {
  const entries = Object.entries(row)
  return (
    <div className="space-y-1.5">
      {entries.map(([k, v]) => (
        <div
          key={k}
          className="rounded-lg px-3 py-2.5"
          style={{ background: 'var(--surface-2)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-semibold text-foreground">
              {humanizeCol(k)}
              <span className="ml-1.5 font-mono text-[10px] font-normal text-text-muted">{k}</span>
            </span>
            <Badge tone={COL_TYPE_TONE[inferType(v)] ?? 'blue'} className="text-[9px] py-0 h-[14px]">{TYPE_LABEL[inferType(v)] ?? inferType(v)}</Badge>
          </div>
          <div className="break-words text-foreground">
            {renderDrawerValue(v)}
          </div>
        </div>
      ))}
    </div>
  )
}

function renderDrawerValue(v: unknown): React.ReactNode {
  if (v == null || v === '') return <span className="text-text-muted italic">—</span>
  if (Array.isArray(v) && v.length > 8 && v.every((x) => typeof x === 'number')) {
    return <span className={CHIP} style={{ background: 'var(--purple-bg)', color: 'var(--purple-fg)' }}><Brain size={11} strokeWidth={2} /> {v.length}-dim vector</span>
  }
  if (typeof v === 'object') {
    return (
      <pre className="whitespace-pre-wrap font-mono text-[11px] text-foreground max-h-64 overflow-auto rounded-md p-2.5" style={{ background: 'var(--surface)' }}>
        {JSON.stringify(v, null, 2)}
      </pre>
    )
  }
  if (typeof v === 'boolean') {
    return <Badge tone={v ? 'emerald' : 'rose'} className="text-[10px]">{String(v)}</Badge>
  }
  const s = String(v)
  const rtl = isArabic(s)
  return <span className="block text-[13px] leading-relaxed text-foreground" dir={rtl ? 'rtl' : undefined} style={rtl ? { textAlign: 'right' } : undefined}>{s}</span>
}

const CHIP = 'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium'

function renderCell(v: unknown, type: string, col: string): React.ReactNode {
  if (v == null || v === '') return <span className="text-text-muted">—</span>

  if (typeof v === 'boolean') {
    return <Badge tone={v ? 'emerald' : 'rose'} className="text-[10px] py-0 h-[17px]">{v ? 'yes' : 'no'}</Badge>
  }

  if (Array.isArray(v)) {
    if (v.length === 0) return <span className="text-text-muted">empty</span>
    // A long all-number array is an embedding vector — show it compactly.
    if (v.length > 8 && v.every((x) => typeof x === 'number')) {
      return (
        <span className={CHIP} style={{ background: 'var(--purple-bg)', color: 'var(--purple-fg)' }} title={`${v.length}-dimensional embedding`}>
          <Brain size={11} strokeWidth={2} /> {v.length}-dim vector
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
        style={{ background: 'var(--surface-2)', color: 'var(--text-secondary)' }} title={JSON.stringify(v).slice(0, 400)}>
        {v.length} item{v.length !== 1 ? 's' : ''}
      </span>
    )
  }

  if (typeof v === 'object') {
    const keys = Object.keys(v as Record<string, unknown>)
    return (
      <span className={CHIP} style={{ background: 'var(--purple-bg)', color: 'var(--purple-fg)' }} title={JSON.stringify(v, null, 2).slice(0, 700)}>
        {'{ }'} {keys.length} field{keys.length !== 1 ? 's' : ''}
      </span>
    )
  }

  if (type === 'timestamptz' && typeof v === 'string') {
    const d = new Date(v)
    return (
      <span className="tabular text-muted-foreground whitespace-nowrap text-[12px]" title={d.toISOString()}>
        {d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
        <span className="text-text-muted"> · {d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
      </span>
    )
  }

  if (type === 'uuid') {
    return <span className="font-mono text-[11px] text-text-muted whitespace-nowrap" title={String(v)}>{String(v).slice(0, 8)}…</span>
  }

  const s = String(v)
  // ID / token / code columns keep monospace so digits line up.
  if (/(^|_)(id|psid|token|ref|code)$/i.test(col) || /^\d{11,}$/.test(s)) {
    return <span className="font-mono text-[12px] text-muted-foreground whitespace-nowrap" title={s}>{s.length > 22 ? s.slice(0, 22) + '…' : s}</span>
  }
  if (type === 'numeric') {
    return <span className="tabular text-foreground text-[13px]">{s}</span>
  }
  // Readable prose — proportional font, wraps to 2 lines, RTL for Arabic.
  const rtl = isArabic(s)
  return (
    <span
      className="block text-[13px] leading-snug text-foreground line-clamp-2"
      dir={rtl ? 'rtl' : undefined}
      style={rtl ? { textAlign: 'right' } : undefined}
      title={s}
    >
      {s}
    </span>
  )
}
