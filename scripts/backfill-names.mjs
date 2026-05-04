// One-shot backfill: read PSIDs from ai_conversations and fill customer_name
// from the Messenger Graph API.
//
// Run once:   node scripts/backfill-names.mjs
//
// Required env vars (put them in .env):
//   VITE_SUPABASE_URL          (already set)
//   SUPABASE_SERVICE_ROLE_KEY  (Supabase → Settings → API → service_role secret)
//   META_PAGE_TOKEN            (Page Access Token from Meta App Dashboard)
//
// If you have multiple pages, run this script once per page by setting the
// matching token + setting PAGE_ID below to scope the rows.

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

// Load .env into process.env
try {
  const env = readFileSync('.env', 'utf8')
  for (const line of env.split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/)
    if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, '')
  }
} catch {}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_ROLE_KEY
const PAGE_TOKEN   = process.env.META_PAGE_TOKEN
const PAGE_ID      = process.env.META_PAGE_ID || null  // optional filter

if (!SUPABASE_URL || !SERVICE_KEY || !PAGE_TOKEN) {
  console.error('Missing env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, META_PAGE_TOKEN')
  process.exit(1)
}

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

async function fetchName(psid) {
  const url = `https://graph.facebook.com/v21.0/${psid}?fields=first_name,last_name,profile_pic&access_token=${PAGE_TOKEN}`
  const r = await fetch(url)
  const data = await r.json()
  if (data.error) return { error: data.error.message }
  const name = [data.first_name, data.last_name].filter(Boolean).join(' ').trim()
  return { name, profile_pic: data.profile_pic ?? null }
}

async function main() {
  let q = sb.from('ai_conversations')
    .select('id, psid, customer_name, page_id')
    .or('customer_name.is.null,customer_name.eq.,customer_name.ilike.client %')
  if (PAGE_ID) q = q.eq('page_id', PAGE_ID)

  const { data, error } = await q
  if (error) { console.error(error); process.exit(1) }
  console.log(`Found ${data.length} rows to backfill.`)

  let ok = 0, fail = 0
  for (const row of data) {
    const { name, error: e, profile_pic } = await fetchName(row.psid)
    if (e || !name) {
      console.log(`  ${row.psid} → skip (${e ?? 'no name'})`)
      fail++; continue
    }
    const { error: ue } = await sb.from('ai_conversations')
      .update({ customer_name: name, profile_pic })
      .eq('id', row.id)
    if (ue) { console.log(`  ${row.psid} → update failed: ${ue.message}`); fail++ }
    else    { console.log(`  ${row.psid} → ${name}`); ok++ }
    await new Promise(r => setTimeout(r, 120))   // be nice to rate limits
  }
  console.log(`\nDone. ${ok} updated, ${fail} skipped.`)
}

main()
