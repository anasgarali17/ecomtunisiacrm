// Client-side resolver for Messenger PSID → human-readable customer names.
// Calls Graph API directly using each page's stored access_token, then writes
// the result to both ai_conversations.customer_name and the messenger_users
// directory. Bypasses the n8n /webhook/names/refresh endpoint entirely.

import { supabase, hasSupabase } from './supabase'

export interface NameResolveResult {
  ok: boolean
  resolved: number
  failed: number
  skipped_no_page: number
  skipped_no_token: number
  total_unresolved: number
  error?: string
}

// A name is "missing" when it's empty, null, or a generic PSID fallback like
// "Client 700001". The trigger sometimes writes those when Graph fails.
export function isMissingName(name: string | null | undefined): boolean {
  if (!name) return true
  const trimmed = String(name).trim()
  if (!trimmed) return true
  if (/^client\s+\d+$/i.test(trimmed)) return true
  if (/^user\s+\d+$/i.test(trimmed)) return true
  if (/^utilisateur\s+\d+$/i.test(trimmed)) return true
  return false
}

interface GraphUser {
  id?: string
  name?: string
  first_name?: string
  last_name?: string
  error?: { message: string }
}

async function fetchPsidName(psid: string, pageToken: string): Promise<string | null> {
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(psid)}?fields=name,first_name,last_name&access_token=${encodeURIComponent(pageToken)}`
  try {
    const res = await fetch(url)
    const json = (await res.json()) as GraphUser
    if (!res.ok || json.error) return null
    const full =
      json.name?.trim() ||
      [json.first_name, json.last_name].filter(Boolean).join(' ').trim()
    return full || null
  } catch {
    return null
  }
}

/**
 * Resolve missing customer names for conversations that don't yet have one.
 * For each unresolved conversation, looks up its page's access_token, asks
 * Graph API for the user's name, then persists the result to both
 * ai_conversations and messenger_users.
 *
 * Returns counts so the UI can display a meaningful summary.
 */
export async function resolveMissingNames(scopePageId?: string): Promise<NameResolveResult> {
  const empty: NameResolveResult = {
    ok: false,
    resolved: 0,
    failed: 0,
    skipped_no_page: 0,
    skipped_no_token: 0,
    total_unresolved: 0,
  }
  if (!hasSupabase || !supabase) return { ...empty, error: 'Supabase non configuré' }

  // Build the page → token lookup once.
  const pageQuery = supabase
    .from('pages')
    .select('id,access_token')
    .not('access_token', 'is', null)
  if (scopePageId) pageQuery.eq('id', scopePageId)
  const { data: pages, error: pErr } = await pageQuery
  if (pErr) return { ...empty, error: pErr.message }

  const tokenByPage: Record<string, string> = {}
  for (const p of pages ?? []) {
    if (p.id && p.access_token) tokenByPage[String(p.id)] = String(p.access_token)
  }

  if (Object.keys(tokenByPage).length === 0) {
    return { ...empty, ok: true, error: scopePageId ? undefined : 'Aucune page avec un access token disponible' }
  }

  // Pull conversations needing a name. We deliberately fetch a wider set
  // (including ones with placeholder names) and filter client-side so the
  // logic for "missing" stays in one place (isMissingName).
  const convQuery = supabase
    .from('ai_conversations')
    .select('psid,page_id,customer_name')
    .limit(1000)
  if (scopePageId) convQuery.eq('page_id', scopePageId)
  const { data: convs, error: cErr } = await convQuery
  if (cErr) return { ...empty, error: cErr.message }

  const unresolved = (convs ?? []).filter((c: any) => isMissingName(c.customer_name))
  let resolved = 0
  let failed = 0
  let skippedNoPage = 0
  let skippedNoToken = 0

  // Sequential to stay polite to Graph API rate limits. ai_conversations is
  // typically small (a few hundred rows). For larger workloads, batch with
  // /?ids=psid1,psid2 — but those still need the same per-page token, so
  // grouping by page_id is the prerequisite.
  const byPage = new Map<string, typeof unresolved>()
  for (const c of unresolved) {
    const key = c.page_id ? String(c.page_id) : ''
    if (!key) { skippedNoPage++; continue }
    if (!byPage.has(key)) byPage.set(key, [])
    byPage.get(key)!.push(c)
  }

  for (const [pageId, rows] of byPage) {
    const token = tokenByPage[pageId]
    if (!token) { skippedNoToken += rows.length; continue }
    for (const row of rows) {
      const name = await fetchPsidName(String(row.psid), token)
      if (!name) { failed++; continue }
      const psid = String(row.psid)
      // Persist to both tables. Don't fail the loop if one update errors —
      // we want partial progress on flaky Supabase responses.
      const results = await Promise.allSettled([
        supabase.from('ai_conversations').update({ customer_name: name }).eq('psid', psid),
        supabase
          .from('messenger_users')
          .upsert({ psid, name, updated_at: new Date().toISOString() }, { onConflict: 'psid' }),
      ])
      const anyOk = results.some((r) => r.status === 'fulfilled' && !(r.value as any)?.error)
      if (anyOk) resolved++; else failed++
    }
  }

  return {
    ok: true,
    resolved,
    failed,
    skipped_no_page: skippedNoPage,
    skipped_no_token: skippedNoToken,
    total_unresolved: unresolved.length,
  }
}
