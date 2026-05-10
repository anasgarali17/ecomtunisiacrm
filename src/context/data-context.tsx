import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useSupabaseSync, type SyncState } from '@/hooks/useSupabaseSync'
import {
  orders as mockOrders,
  conversations as mockConversations,
  messages as mockMessages,
} from '@/data/mock'

export type PageFilter = string | 'all'

interface ContextValue extends SyncState {
  pageFilter: PageFilter
  setPageFilter: (p: PageFilter) => void
}

const Ctx = createContext<ContextValue | null>(null)

const PAGE_FILTER_STORAGE_KEY = 'vario-page-filter'

function readInitialFilter(): PageFilter {
  if (typeof window === 'undefined') return 'all'
  try {
    const v = window.localStorage.getItem(PAGE_FILTER_STORAGE_KEY)
    return (v && v.length > 0) ? v as PageFilter : 'all'
  } catch {
    return 'all'
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const sync = useSupabaseSync()
  const [pageFilter, setPageFilterState] = useState<PageFilter>(readInitialFilter)

  const setPageFilter = (p: PageFilter) => {
    setPageFilterState(p)
    try { window.localStorage.setItem(PAGE_FILTER_STORAGE_KEY, p) } catch {}
  }

  // Source data — fall back to mock when Supabase is empty
  const allOrders        = sync.orders.length        ? sync.orders        : mockOrders
  const allConversations = sync.conversations.length ? sync.conversations : mockConversations
  const allMessages      = Object.keys(sync.messages).length ? sync.messages : mockMessages

  const filtered = useMemo(() => {
    if (pageFilter === 'all') {
      return {
        orders: allOrders,
        conversations: allConversations,
        messages: allMessages,
        products: sync.products,
      }
    }
    const orders        = allOrders.filter((o) => o.pageId === pageFilter)
    const conversations = allConversations.filter((c) => c.pageId === pageFilter)
    const products      = sync.products.filter((p) => p.pageId === null || p.pageId === pageFilter)
    // Trim messages to only conversations still visible
    const visibleConvIds = new Set(conversations.map((c) => c.id))
    const messages: typeof allMessages = {}
    for (const id of Object.keys(allMessages)) {
      if (visibleConvIds.has(id)) messages[id] = allMessages[id]
    }
    return { orders, conversations, messages, products }
  }, [pageFilter, allOrders, allConversations, allMessages, sync.products])

  const value: ContextValue = {
    ...sync,
    products:      filtered.products,
    orders:        filtered.orders,
    conversations: filtered.conversations,
    messages:      filtered.messages,
    pages:         sync.pages,
    pageFilter,
    setPageFilter,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData(): ContextValue {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useData must be used within <DataProvider>')
  return ctx
}
