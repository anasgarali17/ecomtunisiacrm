import { useMemo, useState } from 'react'
import { ConversationList } from '@/features/messenger/conversation-list'
import { MessageThread } from '@/features/messenger/message-thread'
import { CustomerDetails } from '@/features/messenger/customer-details'
import { useData } from '@/context/data-context'
import { safeName } from '@/lib/utils'

export default function MessengerPage() {
  const { conversations: allConversations, messages: allMessages, orders } = useData()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'open' | 'escalated' | 'completed'>('all')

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

  return (
    <div className="h-[calc(100vh-56px)] grid grid-cols-[320px_minmax(0,1fr)_320px]">
      <ConversationList
        conversations={filtered}
        activeId={effectiveActiveId}
        onSelect={setActiveId}
        query={query}
        onQueryChange={setQuery}
        filter={filter}
        onFilterChange={setFilter}
      />
      <MessageThread conversation={active} messages={threadMessages} />
      <CustomerDetails conversation={active} orders={orders} />
    </div>
  )
}
