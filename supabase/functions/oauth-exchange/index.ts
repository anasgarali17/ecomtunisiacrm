import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import { jsonResponse, preflight } from '../_shared/cors.ts'
import { graphGet, type GraphPage, type ExchangedToken } from '../_shared/graph.ts'

const FB_APP_ID = Deno.env.get('FB_APP_ID') ?? ''
const FB_APP_SECRET = Deno.env.get('FB_APP_SECRET') ?? ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

interface Body {
  shortLivedToken?: string
  fbUserId?: string
}

Deno.serve(async (req) => {
  const pre = preflight(req)
  if (pre) return pre
  const origin = req.headers.get('origin')

  try {
    if (!FB_APP_ID || !FB_APP_SECRET) {
      throw new Error('FB_APP_ID or FB_APP_SECRET secret missing on the Edge Function')
    }
    const body = (await req.json().catch(() => ({}))) as Body
    // fbUserId is NOT required — Facebook Login for Business often omits userID in
    // the browser. We resolve the owner from the long-lived token itself below.
    if (!body.shortLivedToken) {
      return jsonResponse({ ok: false, error: 'shortLivedToken is required' }, { status: 400, origin })
    }

    // 1) short-lived user token -> long-lived (~60-day) user token
    const longLived = await graphGet<ExchangedToken>('oauth/access_token', {
      grant_type: 'fb_exchange_token',
      client_id: FB_APP_ID,
      client_secret: FB_APP_SECRET,
      fb_exchange_token: body.shortLivedToken,
    })

    // 2) resolve owner id from the token (don't depend on a browser-supplied id)
    let ownerId: string | null = body.fbUserId ?? null
    try {
      const me = await graphGet<{ id?: string }>('me', { access_token: longLived.access_token, fields: 'id' })
      if (me.id) ownerId = String(me.id)
    } catch { /* keep whatever fbUserId was passed */ }

    // 3) list pages with the long-lived user token -> long-lived page tokens
    const accounts = await graphGet<{ data: GraphPage[] }>('me/accounts', {
      access_token: longLived.access_token,
      fields: 'id,name,access_token,tasks',
      limit: '100',
    })

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
    const rows = accounts.data.map((p) => ({
      id: p.id,
      name: p.name,
      access_token: p.access_token,
      owner_fb_user_id: ownerId,
      is_active: false,
      updated_at: new Date().toISOString(),
    }))
    if (rows.length) {
      const { error } = await supabase.from('pages').upsert(rows, { onConflict: 'id' })
      if (error) throw error
    }

    return jsonResponse(
      {
        ok: true,
        user_token_expires_in: longLived.expires_in ?? null,
        pages: accounts.data.map((p) => ({
          id: p.id,
          name: p.name,
          has_messaging: (p.tasks ?? []).includes('MESSAGING'),
          access_token: p.access_token,
        })),
      },
      { origin },
    )
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, { status: 500, origin })
  }
})
