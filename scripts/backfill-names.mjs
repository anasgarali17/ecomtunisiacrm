// One-shot backfill: fills missing page names and customer names from the
// Graph API.
//
// Run:    node scripts/backfill-names.mjs
//
// Required env vars (put them in .env):
//   VITE_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY     (Supabase → Settings → API → service_role)
//   META_APP_ID                   (default: 1263089435594208)
//   META_APP_SECRET               (used as fallback for public page-name lookups)
//
// How it works:
//   - Reads all rows from `pages` in Supabase.
//   - For pages with no `name`, fetches the name via Graph API using the page
//     access_token if available, otherwise the app token (works for public pages).
//   - For ai_conversations rows with no `customer_name`, looks up the matching
//     page's access_token and calls /{psid}?fields=first_name,last_name.
//     PSID lookups REQUIRE a page access_token — if the page hasn't been
//     OAuth-connected via "Connecter Facebook", those rows stay null.
//
// Optional filter:
//   META_PAGE_ID=123  (only process this page)
//
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

try {
  const env = readFileSync('.env', 'utf8')
  for (const line of env.split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/)
    if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, '')
  }
} catch {}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_ROLE_KEY
const APP_ID       = process.env.META_APP_ID || '1263089435594208'
const APP_SECRET   = process.env.META_APP_SECRET
const PAGE_FILTER  = process.env.META_PAGE_ID || null

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const APP_TOKEN = APP_SECRET ? `${APP_ID}|${APP_SECRET}` : null

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

async function graph(path) {
  const r = await fetch(`https://graph.facebook.com/v21.0${path}`)
  return r.json().catch(() => ({}))
}

async function fetchPageName(pageId, pageToken) {
  const token = pageToken || APP_TOKEN
  if (!token) return null
  const data = await graph(`/${pageId}?fields=name&access_token=${encodeURIComponent(token)}`)
  if (data.error) {
    console.log(`    page ${pageId} → ${data.error.message}`)
    return null
  }
  return data.name || null
}

async function fetchUserInfo(psid, pageToken) {
  if (!pageToken) return null
  const data = await graph(`/${psid}?fields=first_name,last_name,profile_pic&access_token=${encodeURIComponent(pageToken)}`)
  if (data.error) return { error: data.error.message }
  const name = [data.first_name, data.last_name].filter(Boolean).join(' ').trim()
  return { name: name || null, profile_pic: data.profile_pic || null }
}

async function backfillPages() {
  console.log('— Backfilling page names —')
  let q = sb.from('pages').select('id, name, access_token').is('name', null)
  if (PAGE_FILTER) q = q.eq('id', PAGE_FILTER)

  const { data, error } = await q
  if (error) { console.error(error); return }
  console.log(`  ${data.length} pages with missing name.`)
  for (const p of data) {
    const name = await fetchPageName(p.id, p.access_token)
    if (!name) { console.log(`  ${p.id} → could not fetch`); continue }
    const { error: ue } = await sb.from('pages').update({ name }).eq('id', p.id)
    console.log(`  ${p.id} → ${name}${ue ? ` [update failed: ${ue.message}]` : ''}`)
    await new Promise(r => setTimeout(r, 120))
  }
}

async function backfillConversations() {
  console.log('\n— Backfilling customer names —')
  // Build pageId → access_token map
  const { data: pageRows } = await sb.from('pages').select('id, access_token')
  const tokenByPage = new Map()
  ;(pageRows ?? []).forEach(p => { if (p.access_token) tokenByPage.set(String(p.id), p.access_token) })

  let q = sb.from('ai_conversations')
    .select('id, psid, customer_name, page_id')
    .or('customer_name.is.null,customer_name.eq.,customer_name.ilike.client %')
  if (PAGE_FILTER) q = q.eq('page_id', PAGE_FILTER)

  const { data, error } = await q
  if (error) { console.error(error); return }
  console.log(`  ${data.length} conversations with missing customer name.`)

  let ok = 0, fail = 0, noToken = 0
  for (const row of data) {
    const token = tokenByPage.get(String(row.page_id))
    if (!token) {
      console.log(`  psid=${row.psid} page=${row.page_id} → no page access_token (run "Connecter Facebook" first)`)
      noToken++; continue
    }
    const info = await fetchUserInfo(row.psid, token)
    if (!info || info.error || !info.name) {
      console.log(`  psid=${row.psid} → skip (${info?.error ?? 'no name'})`)
      fail++; continue
    }
    const update = { customer_name: info.name }
    if (info.profile_pic) update.profile_pic = info.profile_pic
    const { error: ue } = await sb.from('ai_conversations').update(update).eq('id', row.id)
    if (ue) { console.log(`  psid=${row.psid} → update failed: ${ue.message}`); fail++ }
    else    { console.log(`  psid=${row.psid} → ${info.name}`); ok++ }
    await new Promise(r => setTimeout(r, 120))
  }
  console.log(`\n  Customers: ${ok} updated, ${fail} skipped, ${noToken} blocked (no page token).`)
}

async function main() {
  await backfillPages()
  await backfillConversations()
  console.log('\nDone.')
}

main()
