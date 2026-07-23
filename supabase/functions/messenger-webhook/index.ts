// Facebook Messenger webhook receiver.
// GET  → verifies the webhook subscription (Meta's challenge protocol).
// POST → parses incoming messages, resolves names, upserts into ai_conversations.
//
// Environment variables (set via `supabase secrets set`):
//   SUPABASE_URL                  (auto-injected)
//   SUPABASE_SERVICE_ROLE_KEY     (auto-injected)
//   FB_VERIFY_TOKEN               (must match the one you paste into the Meta App Dashboard)
//   FB_APP_TOKEN                  (optional; used to fetch public Page names when we do not have a page access_token yet, format: {APP_ID}|{APP_SECRET})

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import { runChatbot } from '../_shared/chatbot-engine.ts'

// Supabase Edge Runtime keeps waitUntil promises alive after the response is sent.
declare const EdgeRuntime: { waitUntil?: (p: Promise<unknown>) => void } | undefined

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const VERIFY_TOKEN = Deno.env.get('FB_VERIFY_TOKEN') ?? 'vario_crm_verify_2026'
const APP_TOKEN    = Deno.env.get('FB_APP_TOKEN') ?? ''

const GRAPH = 'https://graph.facebook.com/v21.0'

interface Referral {
  ref?: string
  ad_id?: string
  source?: string
  type?: string
  ads_context_data?: { ad_title?: string; photo_url?: string; video_url?: string }
}

interface MessagingEvent {
  sender?: { id?: string }
  recipient?: { id?: string }
  timestamp?: number
  message?: {
    text?: string
    attachments?: { type?: string; payload?: { url?: string; sticker_id?: number } }[]
    referral?: Referral
  }
  postback?: { title?: string; payload?: string; referral?: Referral }
  referral?: Referral
}

interface WebhookEntry {
  id: string
  messaging?: MessagingEvent[]
}

interface WebhookBody {
  entry?: WebhookEntry[]
  object?: string
}

interface Attachment { type: string; url: string }
interface AdRef {
  adId?: string
  ref?: string
  source?: string
  title?: string
  image?: string
}
interface ParsedEvent {
  psid: string
  page_id: string
  message: string
  timestamp: string
  attachments: Attachment[]
  referral: AdRef | null
  preview: string
}

interface PageRow {
  id: string
  name: string | null
  access_token: string | null
}

function normType(t?: string): string {
  const x = (t ?? '').toLowerCase()
  if (x === 'image' || x === 'audio' || x === 'video' || x === 'file') return x
  return 'file'
}

function attLabel(type: string): string {
  switch (type) {
    case 'image': return '📷 Photo'
    case 'audio': return '🎤 Message vocal'
    case 'video': return '🎥 Vidéo'
    default:      return '📎 Fichier'
  }
}

function parseEvents(body: WebhookBody): ParsedEvent[] {
  const events: ParsedEvent[] = []
  for (const entry of body.entry ?? []) {
    const pageId = String(entry.id)
    for (const m of entry.messaging ?? []) {
      const sid = m.sender?.id ? String(m.sender.id) : ''
      if (!sid || sid === pageId) continue  // skip echoes and empty senders

      const text = m.message?.text || m.postback?.title || m.postback?.payload || ''

      // Media attachments (images, voice notes, video, files)
      const attachments: Attachment[] = []
      for (const a of m.message?.attachments ?? []) {
        const url = a.payload?.url
        if (url) attachments.push({ type: normType(a.type), url })
      }

      // Click-to-Messenger ad referral (the "pub Facebook")
      const rawRef = m.referral || m.message?.referral || m.postback?.referral
      const referral: AdRef | null = rawRef
        ? {
            adId: rawRef.ad_id,
            ref: rawRef.ref,
            source: rawRef.source,
            title: rawRef.ads_context_data?.ad_title,
            image: rawRef.ads_context_data?.photo_url,
          }
        : null

      if (!text && attachments.length === 0 && !referral) continue

      const preview = text
        || (attachments.length ? attLabel(attachments[0].type) : '')
        || (referral ? '📢 Publicité Facebook' : '')

      events.push({
        psid: sid,
        page_id: pageId,
        message: text,
        timestamp: new Date(Number(m.timestamp) || Date.now()).toISOString(),
        attachments,
        referral,
        preview,
      })
    }
  }
  return events
}

// HMAC-SHA256 of the raw body with the FB app secret, compared to the header.
async function validSignature(raw: string, header: string | null): Promise<boolean> {
  const secret = Deno.env.get('FB_APP_SECRET') ?? ''
  if (!secret || !header) return false
  const expected = header.replace(/^sha256=/, '')
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw))
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hex.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ expected.charCodeAt(i)
  return diff === 0
}

async function graphGet(path: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`${GRAPH}/${path.replace(/^\//, '')}`)
    return (await res.json()) as Record<string, unknown>
  } catch { return {} }
}

async function fetchCustomerName(psid: string, pageId: string, pageToken: string | null): Promise<{ name: string | null; profile_pic: string | null }> {
  if (!pageToken) return { name: null, profile_pic: null }

  // Preferred: per-PSID profile lookup (works when the app has profile access).
  const data = await graphGet(`/${psid}?fields=first_name,last_name,profile_pic&access_token=${encodeURIComponent(pageToken)}`)
  if (!data.error) {
    const first = typeof data.first_name === 'string' ? data.first_name : ''
    const last  = typeof data.last_name  === 'string' ? data.last_name  : ''
    const name  = [first, last].filter(Boolean).join(' ').trim() || null
    const pic   = typeof data.profile_pic === 'string' ? data.profile_pic : null
    if (name) return { name, profile_pic: pic }
  }

  // Fallback: this app gets Graph error 100 on PSID profile reads, but the page
  // conversations endpoint still exposes participant names.
  const conv = await graphGet(
    `/${pageId}/conversations?user_id=${encodeURIComponent(psid)}&fields=participants&access_token=${encodeURIComponent(pageToken)}`,
  ) as { data?: { participants?: { data?: { id?: string; name?: string }[] } }[]; error?: unknown }
  if (!conv.error) {
    for (const c of conv.data ?? []) {
      for (const p of c.participants?.data ?? []) {
        if (String(p.id) !== String(pageId) && p.name) {
          return { name: p.name, profile_pic: null }
        }
      }
    }
  }
  return { name: null, profile_pic: null }
}

async function fetchPageName(pageId: string, pageToken: string | null): Promise<string | null> {
  const token = pageToken || APP_TOKEN
  if (!token) return null
  const data = await graphGet(`/${pageId}?fields=name&access_token=${encodeURIComponent(token)}`)
  if (data.error) return null
  return typeof data.name === 'string' ? data.name : null
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url)

  // 1. GET  → Meta webhook verification handshake
  if (req.method === 'GET') {
    const mode      = url.searchParams.get('hub.mode')
    const token     = url.searchParams.get('hub.verify_token')
    const challenge = url.searchParams.get('hub.challenge')
    if (mode === 'subscribe' && token === VERIFY_TOKEN && challenge) {
      return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } })
    }
    return new Response('forbidden', { status: 403 })
  }

  // 2. POST → incoming messages
  if (req.method !== 'POST') {
    return new Response('method not allowed', { status: 405 })
  }

  const raw = await req.text()

  // Optional X-Hub-Signature-256 verification (blocks forged events). Off by
  // default so it can't break live delivery before we confirm it against a real
  // Meta request; enable with CHATBOT_VERIFY_SIGNATURE=1 once verified.
  if (Deno.env.get('CHATBOT_VERIFY_SIGNATURE') === '1') {
    const ok = await validSignature(raw, req.headers.get('x-hub-signature-256'))
    if (!ok) return new Response('invalid signature', { status: 403 })
  }

  let body: WebhookBody = {}
  try { body = JSON.parse(raw) } catch { /* ignore */ }

  const events = parseEvents(body)
  if (!events.length) {
    return new Response(JSON.stringify({ ok: true, count: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

  const pageCache = new Map<string, PageRow | null>()
  async function getPage(pageId: string): Promise<PageRow | null> {
    if (pageCache.has(pageId)) return pageCache.get(pageId)!
    const { data } = await supabase.from('pages').select('id,name,access_token').eq('id', pageId).maybeSingle()
    const row = (data as PageRow | null) ?? null
    pageCache.set(pageId, row)
    return row
  }

  const results: unknown[] = []
  for (const evt of events) {
    const page = await getPage(evt.page_id)
    const pageToken = page?.access_token || null

    // Backfill page name if missing
    if (!page?.name) {
      const fetched = await fetchPageName(evt.page_id, pageToken)
      const row = { id: evt.page_id, name: fetched ?? null } as Record<string, unknown>
      if (fetched) {
        await supabase.from('pages').upsert(row, { onConflict: 'id' })
        pageCache.set(evt.page_id, { ...(page ?? { id: evt.page_id, name: null, access_token: null }), name: fetched })
      } else if (!page) {
        // Create the pages row so the CRM shows this Page even if we can't resolve its name
        await supabase.from('pages').upsert({ id: evt.page_id }, { onConflict: 'id' })
      }
    }

    // Look up existing name only (append itself is done atomically by the RPC).
    const { data: existRows } = await supabase
      .from('ai_conversations')
      .select('customer_name,profile_pic')
      .eq('psid', evt.psid)
      .limit(1)
    const existing = (existRows && existRows[0]) as Record<string, unknown> | undefined

    // Resolve customer name if we don't already have one
    let customerName: string | null = (existing?.customer_name as string | null) ?? null
    let profilePic:  string | null = (existing?.profile_pic  as string | null) ?? null
    if (!customerName && pageToken) {
      const u = await fetchCustomerName(evt.psid, evt.page_id, pageToken)
      if (u.name) customerName = u.name
      if (u.profile_pic) profilePic = u.profile_pic
    }

    const newMsg: Record<string, unknown> = { sender: 'customer', message: evt.message, timestamp: evt.timestamp }
    if (evt.attachments.length) newMsg.attachments = evt.attachments
    if (evt.referral) newMsg.referral = evt.referral

    // Atomic server-side append (conversation || newMsg) — two messages from the
    // same PSID arriving close together can no longer clobber each other.
    await supabase.rpc('append_customer_message', {
      p_psid: evt.psid,
      p_page_id: evt.page_id,
      p_message: newMsg,
      p_last_message: evt.preview,
      p_timestamp: evt.timestamp,
      p_customer_name: customerName ?? null,
      p_profile_pic: profilePic ?? null,
    })

    // Fire the chatbot engine in the background (inert until OPENAI_API_KEY is
    // set and the page's chatbot is activated — see gates inside runChatbot).
    const job = runChatbot({ psid: evt.psid, page_id: evt.page_id, timestamp: evt.timestamp })
      .then((r) => console.log('[chatbot]', evt.psid, r))
      .catch((e) => console.error('[chatbot] error:', (e as Error).message))
    try {
      if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(job)
    } catch { /* fall through: promise still runs */ }

    results.push({ psid: evt.psid, page_id: evt.page_id, has_page_token: !!pageToken })
  }

  return new Response(JSON.stringify({ ok: true, count: results.length, results }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
