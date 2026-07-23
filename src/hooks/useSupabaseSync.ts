import { useEffect, useState, useCallback } from 'react'
import { supabase, hasSupabase } from '@/lib/supabase'
import { mapProduct, mapOrder, mapConversation, extractMessages } from '@/lib/supabase-mappers'
import type { Order, Conversation, Message, Product } from '@/types'

export interface PageRef { id: string; name: string }

export interface SyncState {
  products: Product[]
  orders: Order[]
  conversations: Conversation[]
  messages: Record<string, Message[]>
  pages: PageRef[]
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
  const [pages, setPages] = useState<PageRef[]>([])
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

      // Messenger user directory (PSID → name) — fallback name source
      const { data: dirRows, error: dirErr } = await supabase!
        .from('messenger_users').select('psid,name')
      if (dirErr) supabaseFails++
      else supabaseHits++

      // Pages directory (page_id → page name)
      const { data: pageRows, error: pageErr } = await supabase!
        .from('pages').select('id,name')
      if (pageErr) supabaseFails++
      else supabaseHits++
      const pageNameById: Record<string, string> = {}
      ;(pageRows ?? []).forEach((p: any) => {
        if (p.id) pageNameById[String(p.id)] = p.name ?? `Page ${String(p.id).slice(-6)}`
      })

      // Conversations — fetched BEFORE orders so order customer names match the
      // exact names shown in the Messenger section.
      const { data: convRows, error: convErr } = await supabase!
        .from('ai_conversations').select('*')
        .order('updated_at', { ascending: false }).limit(500)
      if (convErr) supabaseFails++
      else supabaseHits++

      // PSID → display name: prefer the resolved ai_conversations name (same source
      // Messenger shows), fall back to the messenger_users directory. Skip placeholders.
      const isPlaceholder = (n: string) => /^(client|user|utilisateur)\s+\d+$/i.test(n)
      const nameByPsid: Record<string, string> = {}
      ;(dirRows ?? []).forEach((r: any) => {
        const nm = r.name ? String(r.name).trim() : ''
        if (r.psid && nm && !isPlaceholder(nm)) nameByPsid[String(r.psid)] = nm
      })
      ;(convRows ?? []).forEach((c: any) => {
        const nm = c.customer_name ? String(c.customer_name).trim() : ''
        if (c.psid && nm && !isPlaceholder(nm)) nameByPsid[String(c.psid)] = nm
      })

      // Orders — one Order per customer_orders row (each a real purchase, so repeat
      // buys are counted), plus any in-progress extraction with no confirmed order yet.
      const orderRowsArr = (orderRows ?? []) as any[]
      const psidsWithOrder = new Set(orderRowsArr.map((o) => String(o.psid)))
      const builtOrders: Order[] = orderRowsArr.map((ord) => {
        const psid = String(ord.psid)
        return mapOrder({ ...(extByPsid.get(psid) ?? {}), ...ord, psid }, pageNameById, nameByPsid)
      })
      for (const [psid, ext] of extByPsid) {
        if (!psidsWithOrder.has(psid)) builtOrders.push(mapOrder({ ...(ext as any), psid }, pageNameById, nameByPsid))
      }
      setOrders(builtOrders)

      // Include any orphan page_ids referenced by conversations but missing from pages table.
      ;(convRows ?? []).forEach((c: any) => {
        if (c.page_id && !pageNameById[String(c.page_id)]) {
          pageNameById[String(c.page_id)] = `Page ${String(c.page_id).slice(-6)}`
        }
      })
      setPages(Object.entries(pageNameById).map(([id, name]) => ({ id, name })))

      const convs = (convRows ?? []).map((c: any) => mapConversation(c, pageNameById, nameByPsid))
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
    const onEvt = (table: string) => (payload: any) => {
      // eslint-disable-next-line no-console
      console.log('[realtime]', table, payload.eventType ?? payload.type)
      load()
    }
    const channel = supabase!
      .channel('vario-crm-live')
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'customer_orders' },   onEvt('customer_orders'))
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'order_extractions' }, onEvt('order_extractions'))
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'ai_conversations' },  onEvt('ai_conversations'))
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'messenger_users' },   onEvt('messenger_users'))
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'pages' },             onEvt('pages'))
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'products' },          onEvt('products'))
      .subscribe((status) => {
        // eslint-disable-next-line no-console
        console.log('[realtime] channel status:', status)
      })
    return () => { supabase!.removeChannel(channel) }
  }, [load])

  // Polling fallback — refetches every 5s in case realtime is broken
  useEffect(() => {
    if (!hasSupabase) return
    const id = setInterval(() => { void load() }, 5000)
    return () => clearInterval(id)
  }, [load])

  return { products, orders, conversations, messages, pages, loading, source, error, lastSyncAt, refresh: load }
}
