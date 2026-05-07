import { createContext, useContext, type ReactNode } from 'react'
import { useSupabaseSync, type SyncState } from '@/hooks/useSupabaseSync'
import {
  orders as mockOrders,
  conversations as mockConversations,
  messages as mockMessages,
} from '@/data/mock'

const Ctx = createContext<SyncState | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const sync = useSupabaseSync()

  // Products mirror Supabase exactly (no mock fallback). Other tables fall back to mock so the demo isn't empty.
  const value: SyncState = {
    ...sync,
    products:      sync.products,
    orders:        sync.orders.length        ? sync.orders        : mockOrders,
    conversations: sync.conversations.length ? sync.conversations : mockConversations,
    messages:      Object.keys(sync.messages).length ? sync.messages : mockMessages,
    pages:         sync.pages,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData(): SyncState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useData must be used within <DataProvider>')
  return ctx
}
