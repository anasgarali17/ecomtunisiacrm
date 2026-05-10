// Server-side calls (via n8n) to exchange tokens and persist pages.

const N8N_BASE = import.meta.env.VITE_N8N_BASE_URL as string | undefined

export interface ExchangeResponse {
  ok: boolean
  pages: { id: string; name: string; has_messaging: boolean; access_token?: string }[]
  error?: string
}

export async function exchangeToken(shortLivedToken: string, fbUserId: string): Promise<ExchangeResponse> {
  if (!N8N_BASE) throw new Error('VITE_N8N_BASE_URL not set')
  const url = `${N8N_BASE}/webhook/oauth/exchange`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shortLivedToken, fbUserId }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? `n8n error (${res.status})`)
  return json as ExchangeResponse
}

export interface BackfillResponse {
  ok: boolean
  count?: number
  error?: string | null
}

export async function backfillConversations(pageId: string, pageAccessToken: string): Promise<BackfillResponse> {
  if (!N8N_BASE) throw new Error('VITE_N8N_BASE_URL not set')
  const url = `${N8N_BASE}/webhook/backfill/conversations`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageId, pageAccessToken }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? `n8n error (${res.status})`)
  return json as BackfillResponse
}

export interface RefreshNamesResponse {
  ok: boolean
  pages_updated?: number
  customers_updated?: number
  customers_skipped_no_token?: number
  error?: string
}

export async function refreshNames(pageId?: string): Promise<RefreshNamesResponse> {
  if (!N8N_BASE) throw new Error('VITE_N8N_BASE_URL not set')
  const url = `${N8N_BASE}/webhook/names/refresh`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pageId ? { pageId } : {}),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? `n8n error (${res.status})`)
  return json as RefreshNamesResponse
}
