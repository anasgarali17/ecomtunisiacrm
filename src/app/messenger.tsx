import { useEffect, useMemo, useState } from 'react'
import { ConversationList } from '@/features/messenger/conversation-list'
import { MessageThread } from '@/features/messenger/message-thread'
import { CustomerDetails } from '@/features/messenger/customer-details'
import { useData } from '@/context/data-context'
import { safeName } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { resolveMissingNames, isMissingName } from '@/lib/name-resolver'

type MobileView = 'list' | 'thread' | 'details'

export default function MessengerPage() {
  const {
    conversations: allConversations,
    messages: allMessages,
    orders,
    pages: connectedPages,
    pageFilter,
    setPageFilter,
    refresh,
  } = useData()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'open' | 'escalated' | 'completed'>('all')
  const [mobileView, setMobileView] = useState<MobileView>('list')
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncStatus, setSyncStatus] = useState<string | null>(null)

  const unresolvedCount = useMemo(
    () => allConversations.filter((c) => isMissingName(c.customerName)).length,
    [allConversations],
  )

  const onSyncNames = async () => {
    if (syncBusy) return
    setSyncBusy(true)
    setSyncStatus(null)
    const scope = pageFilter === 'all' ? undefined : pageFilter
    const r = await resolveMissingNames(scope)
    setSyncBusy(false)
    if (!r.ok) {
      setSyncStatus(r.error ?? 'Échec de la synchronisation')
      return
    }
    const parts: string[] = []
    if (r.resolved > 0) parts.push(`${r.resolved} nom(s) résolu(s)`)
    if (r.failed > 0) parts.push(`${r.failed} échec(s)`)
    if (r.skipped_no_page > 0) parts.push(`${r.skipped_no_page} sans page`)
    if (r.skipped_no_token > 0) parts.push(`${r.skipped_no_token} sans token`)
    setSyncStatus(parts.length ? parts.join(' · ') : 'Aucun nom à résoudre')
    refresh()
  }

  // Auto-dismiss the status banner after 6 seconds so it doesn't linger.
  useEffect(() => {
    if (!syncStatus) return
    const t = setTimeout(() => setSyncStatus(null), 6000)
    return () => clearTimeout(t)
  }, [syncStatus])

  const pages = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of connectedPages) {
      map.set(p.id, p.name)
    }
    for (const c of allConversations) {
      if (c.pageId && !map.has(c.pageId)) {
        map.set(c.pageId, c.pageName ?? `Page ${c.pageId.slice(-6)}`)
      }
    }
    return Array.from(map, ([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [connectedPages, allConversations])

  // Conversations are already filtered by page in the data context, so we only
  // apply local status + search filters here.
  const filtered = useMemo(() => {
    return allConversations.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false
      if (!query.trim()) return true
      const hay = `${safeName(c.customerName)} ${c.lastMessage} ${c.pageName ?? ''}`.toLowerCase()
      return hay.includes(query.toLowerCase())
    })
  }, [query, filter, allConversations])

  const effectiveActiveId = activeId ?? allConversations[0]?.id ?? null
  const active = allConversations.find((c) => c.id === effectiveActiveId) ?? null
  const threadMessages = active ? allMessages[active.id] ?? [] : []

  const handleSelect = (id: string) => {
    setActiveId(id)
    setMobileView('thread')
  }

  return (
    <div className="h-full overflow-hidden md:grid md:grid-cols-[320px_minmax(0,1fr)_320px] md:grid-rows-[minmax(0,1fr)]">
      <div className={cn('h-full min-h-0 overflow-hidden', mobileView === 'list' ? 'block' : 'hidden md:block')}>
        <ConversationList
          conversations={filtered}
          activeId={effectiveActiveId}
          onSelect={handleSelect}
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={setFilter}
          pages={pages}
          pageFilter={pageFilter}
          onPageFilterChange={setPageFilter}
          unresolvedCount={unresolvedCount}
          syncBusy={syncBusy}
          syncStatus={syncStatus}
          onSyncNames={() => void onSyncNames()}
        />
      </div>
      <div className={cn('h-full min-h-0 overflow-hidden', mobileView === 'thread' ? 'block' : 'hidden md:block')}>
        <MessageThread
          conversation={active}
          messages={threadMessages}
          onMobileBack={() => setMobileView('list')}
          onMobileShowDetails={() => setMobileView('details')}
        />
      </div>
      <div className={cn('h-full min-h-0 overflow-hidden', mobileView === 'details' ? 'block' : 'hidden md:block')}>
        <CustomerDetails
          conversation={active}
          orders={orders}
          onMobileBack={() => setMobileView('thread')}
        />
      </div>
    </div>
  )
}
