import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSupabaseSync, type SyncState } from '@/hooks/useSupabaseSync'
import { useAuth } from '@/context/auth-context'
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
  const { accessiblePageIds } = useAuth()
  const [pageFilter, setPageFilterState] = useState<PageFilter>(readInitialFilter)

  const setPageFilter = (p: PageFilter) => {
    setPageFilterState(p)
    try { window.localStorage.setItem(PAGE_FILTER_STORAGE_KEY, p) } catch {}
  }

  // If the user loses access to the currently-selected page, drop the filter.
  useEffect(() => {
    if (accessiblePageIds === 'all') return
    if (pageFilter !== 'all' && !accessiblePageIds.includes(pageFilter)) {
      setPageFilter('all')
    }
  }, [accessiblePageIds, pageFilter])

  // Source data — fall back to mock when Supabase is empty
  const allOrders        = sync.orders.length        ? sync.orders        : mockOrders
  const allConversations = sync.conversations.length ? sync.conversations : mockConversations
  const allMessages      = Object.keys(sync.messages).length ? sync.messages : mockMessages

  const filtered = useMemo(() => {
    // Step 1: enforce per-user page access for non-admins
    const allowed = accessiblePageIds === 'all' ? null : new Set(accessiblePageIds)
    const accessOrders        = allowed ? allOrders.filter((o) => { const pid = o.pageId; return pid !== null && allowed.has(pid) }) : allOrders
    const accessConversations = allowed ? allConversations.filter((c) => { const pid = c.pageId; return pid !== null && allowed.has(pid) }) : allConversations
    const accessProducts      = allowed
      ? sync.products.filter((p) => p.pageId === null || allowed.has(p.pageId))
      : sync.products
    const accessPages         = allowed ? sync.pages.filter((p) => allowed.has(p.id)) : sync.pages

    // Step 2: apply the user's current page-filter selection on top
    if (pageFilter === 'all') {
      const visibleConvIds = new Set(accessConversations.map((c) => c.id))
      const messages: typeof allMessages = {}
      for (const id of Object.keys(allMessages)) {
        if (visibleConvIds.has(id)) messages[id] = allMessages[id]
      }
      return {
        orders: accessOrders,
        conversations: accessConversations,
        messages,
        products: accessProducts,
        pages: accessPages,
      }
    }
    const orders        = accessOrders.filter((o) => o.pageId === pageFilter)
    const conversations = accessConversations.filter((c) => c.pageId === pageFilter)
    const products      = accessProducts.filter((p) => p.pageId === null || p.pageId === pageFilter)
    const visibleConvIds = new Set(conversations.map((c) => c.id))
    const messages: typeof allMessages = {}
    for (const id of Object.keys(allMessages)) {
      if (visibleConvIds.has(id)) messages[id] = allMessages[id]
    }
    return { orders, conversations, messages, products, pages: accessPages }
  }, [pageFilter, accessiblePageIds, allOrders, allConversations, allMessages, sync.products, sync.pages])

  const value: ContextValue = {
    ...sync,
    products:      filtered.products,
    orders:        filtered.orders,
    conversations: filtered.conversations,
    messages:      filtered.messages,
    pages:         filtered.pages,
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
