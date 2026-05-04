import { useEffect, useState, useCallback } from 'react'
import { supabase, hasSupabase } from '@/lib/supabase'
import { mapProduct, mapOrder, mapConversation, extractMessages } from '@/lib/supabase-mappers'
import type { Order, Conversation, Message, Product } from '@/types'

export interface SyncState {
  products: Product[]
  orders: Order[]
  conversations: Conversation[]
  messages: Record<string, Message[]>
  loading: boolean
  source: 'supabase' | 'mock' | 'mixed'
  error: string | null
  lastSyncAt: Date | null
  refresh: () => void
}

export function useSupabaseSync(): SyncState {
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [messages, setMessages] = useState<Record<string, Message[]>>({})
  const [loading, setLoading] = useState(hasSupabase)
  const [error, setError] = useState<string | null>(null)
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null)
  const [source, setSource] = useState<SyncState['source']>('mock')

  const load = useCallback(async () => {
    if (!hasSupabase) { setLoading(false); return }
    setLoading(true)
    setError(null)
    let supabaseHits = 0
    let supabaseFails = 0

    try {
      // Products
      const { data: prodRows, error: prodErr } = await supabase!
        .from('products').select('*').order('id', { ascending: true })
      if (prodErr) supabaseFails++
      else { supabaseHits++; setProducts((prodRows ?? []).map(mapProduct)) }

      // Orders: customer_orders ⨝ order_extractions
      const { data: orderRows, error: ordErr } = await supabase!
        .from('customer_orders').select('*')
        .order('order_date', { ascending: false }).limit(500)
      if (ordErr) supabaseFails++
      else supabaseHits++

      const { data: extRows, error: extErr } = await supabase!
        .from('order_extractions').select('*').limit(500)
      if (extErr) supabaseFails++
      else supabaseHits++

      const extByPsid = new Map((extRows ?? []).map((e: any) => [String(e.psid), e]))
      const allPsids = new Set<string>([
        ...(orderRows ?? []).map((o: any) => String(o.psid)),
        ...(extRows ?? []).map((e: any) => String(e.psid)),
      ])

      const pageIds = new Set<string>()
      const mergedOrders: Order[] = []
      for (const psid of allPsids) {
        const ord = (orderRows ?? []).find((o: any) => String(o.psid) === psid)
        const ext = extByPsid.get(psid)
        const merged = { ...(ext ?? {}), ...(ord ?? {}), psid }
        if (merged.page_id) pageIds.add(merged.page_id)
        mergedOrders.push(mapOrder(merged))
      }

      const pageNameById: Record<string, string> = {}
      pageIds.forEach((pid) => { pageNameById[pid] = `Page ${pid.slice(-6)}` })
      mergedOrders.forEach((o) => {
        if (!o.pageName) {
          // re-derive
        }
      })
      setOrders(mergedOrders)

      // Conversations
      const { data: convRows, error: convErr } = await supabase!
        .from('ai_conversations').select('*')
        .order('updated_at', { ascending: false }).limit(500)
      if (convErr) supabaseFails++
      else supabaseHits++

      const convs = (convRows ?? []).map((c: any) => mapConversation(c, pageNameById))
      setConversations(convs)

      const msgMap: Record<string, Message[]> = {}
      ;(convRows ?? []).forEach((c: any) => {
        const id = `conv-${c.psid}`
        msgMap[id] = extractMessages(c)
      })
      setMessages(msgMap)

      if (supabaseHits === 0) setSource('mock')
      else if (supabaseFails === 0) setSource('supabase')
      else setSource('mixed')

      setLastSyncAt(new Date())
    } catch (e: any) {
      setError(e?.message ?? String(e))
      setSource('mock')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  // Realtime
  useEffect(() => {
    if (!hasSupabase) return
    const channel = supabase!
      .channel('vario-crm-live')
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'customer_orders' }, () => load())
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'order_extractions' }, () => load())
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'ai_conversations' }, () => load())
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'products' }, () => load())
      .subscribe()
    return () => { supabase!.removeChannel(channel) }
  }, [load])

  return { products, orders, conversations, messages, loading, source, error, lastSyncAt, refresh: load }
}
