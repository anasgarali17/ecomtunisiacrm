import { Search, Facebook, ChevronDown, UserCheck } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import type { Conversation } from '@/types'

interface PageOption { id: string; name: string }

interface Props {
  conversations: Conversation[]
  activeId: string | null
  onSelect: (id: string) => void
  query: string
  onQueryChange: (q: string) => void
  filter: 'all' | 'open' | 'escalated' | 'completed'
  onFilterChange: (f: 'all' | 'open' | 'escalated' | 'completed') => void
  pages: PageOption[]
  pageFilter: string | 'all'
  onPageFilterChange: (id: string | 'all') => void
  unresolvedCount: number
  syncBusy: boolean
  syncStatus?: string | null
  onSyncNames: () => void
}

const FILTERS: { key: Props['filter']; label: string }[] = [
  { key: 'all',        label: 'Toutes'     },
  { key: 'open',       label: 'Ouvertes'   },
  { key: 'escalated',  label: 'Escaladées' },
  { key: 'completed',  label: 'Terminées'  },
]

const STATUS_DOT: Record<Conversation['status'], string> = {
  open:       'var(--success)',
  escalated:  'var(--danger)',
  human:      'var(--purple-fg)',
  completed:  'var(--text-muted)',
}

export function ConversationList({
  conversations, activeId, onSelect, query, onQueryChange, filter, onFilterChange,
  pages, pageFilter, onPageFilterChange,
  unresolvedCount, syncBusy, syncStatus, onSyncNames,
}: Props) {
  const selectedPageName = pageFilter === 'all'
    ? 'Toutes les pages'
    : pages.find((p) => p.id === pageFilter)?.name ?? 'Page inconnue'
  return (
    <div className="flex h-full flex-col border-r border-[var(--border)] bg-surface">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 space-y-3 border-b border-[var(--border)]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Messenger</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{conversations.length} conversations</p>
          </div>
          <button
            type="button"
            onClick={onSyncNames}
            disabled={syncBusy}
            title={
              unresolvedCount > 0
                ? `${unresolvedCount} nom(s) à résoudre via Graph API`
                : 'Resynchroniser les noms depuis Facebook'
            }
            className={cn(
              'shrink-0 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors border',
              unresolvedCount > 0
                ? 'border-[var(--brand)] text-[var(--brand)] bg-[var(--brand-soft)] hover:bg-[var(--brand)] hover:text-white'
                : 'border-[var(--border)] text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
              syncBusy && 'opacity-60 cursor-progress',
            )}
          >
            <UserCheck size={12} strokeWidth={1.75} className={syncBusy ? 'animate-pulse' : ''} />
            {syncBusy
              ? 'Synchro…'
              : unresolvedCount > 0
                ? `${unresolvedCount} à résoudre`
                : 'Sync noms'}
          </button>
        </div>
        {syncStatus && (
          <div
            className="text-[11px] px-2.5 py-1.5 rounded-md"
            style={{ background: 'var(--emerald-bg)', color: 'var(--emerald-fg)' }}
          >
            {syncStatus}
          </div>
        )}
        {pages.length > 0 && (
          <div className="relative">
            <Facebook
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--blue-fg)] pointer-events-none"
              size={14}
              strokeWidth={1.75}
            />
            <select
              value={pageFilter}
              onChange={(e) => onPageFilterChange(e.target.value as string | 'all')}
              className="appearance-none w-full h-9 pl-9 pr-9 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-sm text-foreground hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] focus:ring-offset-0 truncate"
              title={selectedPageName}
            >
              <option value="all">Toutes les pages ({pages.length})</option>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <ChevronDown
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              size={14}
              strokeWidth={1.75}
            />
          </div>
        )}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
          <Input
            placeholder="Rechercher…"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto -mx-1 px-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => onFilterChange(f.key)}
              className={cn(
                'shrink-0 px-2.5 h-7 rounded-md text-xs font-medium transition-colors',
                filter === f.key
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 && (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            Aucune conversation.
          </div>
        )}
        {(() => {
          const escalated = conversations.filter((c) => c.status === 'escalated')
          const others    = conversations.filter((c) => c.status !== 'escalated')
          const renderRow = (c: typeof conversations[number]) => {
            const name = safeName(c.customerName)
            const active = c.id === activeId
            return (
              <button
                key={c.id}
                onClick={() => onSelect(c.id)}
                className={cn(
                  'w-full text-left flex items-start gap-3 px-4 py-3 border-b border-[var(--border)] transition-colors',
                  active ? '' : 'hover:bg-[var(--surface-2)]',
                )}
                style={active ? { background: 'rgba(14, 45, 95, 0.08)' } : undefined}
              >
                <div className="relative shrink-0">
                  <div
                    className="flex items-center justify-center text-[13px] font-semibold text-foreground"
                    style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
                  >
                    {initials(c.customerName)}
                  </div>
                  <span
                    className="absolute bottom-0 right-0"
                    style={{
                      width: 9, height: 9, borderRadius: 999,
                      background: STATUS_DOT[c.status],
                      boxShadow: '0 0 0 2px var(--surface)',
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground truncate">{name}</span>
                    <span className="text-[11px] text-muted-foreground shrink-0 tabular">{timeAgo(c.lastActive)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{c.lastMessage}</p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Badge tone="neutral" className="text-[10px] py-0 h-[18px]">{c.pageName}</Badge>
                    {c.status === 'escalated' && <Badge tone="rose" className="text-[10px] py-0 h-[18px]">Escaladée</Badge>}
                  </div>
                </div>
              </button>
            )
          }
          return (
            <>
              {others.map(renderRow)}
              {escalated.length > 0 && others.length > 0 && (
                <div
                  aria-hidden
                  className="h-2"
                  style={{ background: 'var(--surface-2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}
                />
              )}
              {escalated.map(renderRow)}
            </>
          )
        })()}
      </div>
    </div>
  )
}
