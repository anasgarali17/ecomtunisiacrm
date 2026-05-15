// Server-side calls to exchange tokens and persist pages.
// Routes to either Supabase Edge Functions (VITE_USE_EDGE_FUNCTIONS=1)
// or to n8n webhooks (default).

import { supabase, hasSupabase } from './supabase'

const N8N_BASE = import.meta.env.VITE_N8N_BASE_URL as string | undefined
const USE_EDGE = import.meta.env.VITE_USE_EDGE_FUNCTIONS === '1'

async function callEdge<T>(name: string, body: Record<string, unknown>): Promise<T> {
  if (!hasSupabase || !supabase) throw new Error('Supabase not configured')
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) throw new Error(error.message)
  return data as T
}

async function callN8n<T>(path: string, body: Record<string, unknown>): Promise<T> {
  if (!N8N_BASE) throw new Error('VITE_N8N_BASE_URL not set')
  const res = await fetch(`${N8N_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? `n8n error (${res.status})`)
  return json as T
}

export interface ExchangeResponse {
  ok: boolean
  pages: { id: string; name: string; has_messaging: boolean; access_token?: string }[]
  error?: string
}

export async function exchangeToken(shortLivedToken: string, fbUserId: string): Promise<ExchangeResponse> {
  return USE_EDGE
    ? callEdge<ExchangeResponse>('oauth-exchange', { shortLivedToken, fbUserId })
    : callN8n<ExchangeResponse>('/webhook/oauth/exchange', { shortLivedToken, fbUserId })
}

export interface BackfillResponse {
  ok: boolean
  count?: number
  error?: string | null
}

export async function backfillConversations(pageId: string, pageAccessToken: string): Promise<BackfillResponse> {
  return USE_EDGE
    ? callEdge<BackfillResponse>('backfill-conversations', { pageId, pageAccessToken })
    : callN8n<BackfillResponse>('/webhook/backfill/conversations', { pageId, pageAccessToken })
}

export interface RefreshNamesResponse {
  ok: boolean
  pages_updated?: number
  customers_updated?: number
  customers_skipped_no_token?: number
  error?: string
}

export async function refreshNames(pageId?: string): Promise<RefreshNamesResponse> {
  const body = pageId ? { pageId } : {}
  return USE_EDGE
    ? callEdge<RefreshNamesResponse>('refresh-names', body)
    : callN8n<RefreshNamesResponse>('/webhook/names/refresh', body)
}
