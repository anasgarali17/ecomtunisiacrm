import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import { jsonResponse, preflight } from '../_shared/cors.ts'
import { graphGet } from '../_shared/graph.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

interface Body { pageId?: string }

Deno.serve(async (req) => {
  const pre = preflight(req)
  if (pre) return pre
  const origin = req.headers.get('origin')

  try {
    const body = (await req.json().catch(() => ({}))) as Body
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

    const pagesQuery = supabase
      .from('pages')
      .select('id,name,access_token')
      .not('access_token', 'is', null)
    if (body.pageId) pagesQuery.eq('id', body.pageId)
    const { data: pages, error: pErr } = await pagesQuery
    if (pErr) throw pErr

    let pagesUpdated = 0
    let customersUpdated = 0
    let customersSkippedNoToken = 0

    for (const page of pages ?? []) {
      try {
        const meta = await graphGet<{ id: string; name: string }>(page.id, {
          fields: 'id,name',
          access_token: page.access_token!,
        })
        if (meta.name && meta.name !== page.name) {
          await supabase.from('pages').update({ name: meta.name }).eq('id', page.id)
          pagesUpdated++
        }

        const { data: convs } = await supabase
          .from('ai_conversations')
          .select('psid,customer_name')
          .eq('page_id', page.id)
          .or('customer_name.is.null,customer_name.like.Client %')
          .limit(200)

        for (const c of convs ?? []) {
          try {
            const u = await graphGet<{ first_name?: string; last_name?: string; name?: string }>(c.psid, {
              fields: 'first_name,last_name,name',
              access_token: page.access_token!,
            })
            const full = u.name ?? [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
            if (full) {
              await supabase.from('ai_conversations').update({ customer_name: full }).eq('psid', c.psid)
              customersUpdated++
            }
          } catch {
            // skip individual psid failures (deleted profile, opt-out, etc.)
          }
        }
      } catch {
        // page-level Graph failure (expired token) — count silently
      }
    }

    const { count: noTokenCount } = await supabase
      .from('ai_conversations')
      .select('psid', { count: 'exact', head: true })
      .is('customer_name', null)
    customersSkippedNoToken = noTokenCount ?? 0

    return jsonResponse(
      { ok: true, pages_updated: pagesUpdated, customers_updated: customersUpdated, customers_skipped_no_token: customersSkippedNoToken },
      { origin },
    )
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, { status: 500, origin })
  }
})
