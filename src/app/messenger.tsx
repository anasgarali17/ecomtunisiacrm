import { useMemo, useState } from 'react'
import { ConversationList } from '@/features/messenger/conversation-list'
import { MessageThread } from '@/features/messenger/message-thread'
import { CustomerDetails } from '@/features/messenger/customer-details'
import { useData } from '@/context/data-context'
import { safeName } from '@/lib/utils'
import { cn } from '@/lib/utils'

type MobileView = 'list' | 'thread' | 'details'

export default function MessengerPage() {
  const { conversations: allConversations, messages: allMessages, orders } = useData()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'open' | 'escalated' | 'completed'>('all')
  const [mobileView, setMobileView] = useState<MobileView>('list')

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
    <div className="h-[calc(100vh-56px)] md:grid md:grid-cols-[320px_minmax(0,1fr)_320px]">
      <div className={cn('h-full', mobileView === 'list' ? 'block' : 'hidden md:block')}>
        <ConversationList
          conversations={filtered}
          activeId={effectiveActiveId}
          onSelect={handleSelect}
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={setFilter}
        />
      </div>
      <div className={cn('h-full', mobileView === 'thread' ? 'block' : 'hidden md:block')}>
        <MessageThread
          conversation={active}
          messages={threadMessages}
          onMobileBack={() => setMobileView('list')}
          onMobileShowDetails={() => setMobileView('details')}
        />
      </div>
      <div className={cn('h-full', mobileView === 'details' ? 'block' : 'hidden md:block')}>
        <CustomerDetails
          conversation={active}
          orders={orders}
          onMobileBack={() => setMobileView('thread')}
        />
      </div>
    </div>
  )
}
