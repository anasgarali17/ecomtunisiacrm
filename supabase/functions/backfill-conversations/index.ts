import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import { jsonResponse, preflight } from '../_shared/cors.ts'
import { graphGet } from '../_shared/graph.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

interface Body { pageId?: string; pageAccessToken?: string }

interface ConvNode {
  id: string
  updated_time: string
  participants?: { data: Array<{ id: string; name?: string }> }
  messages?: { data: Array<{ id: string; message?: string; created_time: string; from?: { id: string; name?: string } }> }
}

Deno.serve(async (req) => {
  const pre = preflight(req)
  if (pre) return pre
  const origin = req.headers.get('origin')

  try {
    const body = (await req.json().catch(() => ({}))) as Body
    if (!body.pageId || !body.pageAccessToken) {
      return jsonResponse({ ok: false, error: 'pageId and pageAccessToken are required' }, { status: 400, origin })
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

    const convs = await graphGet<{ data: ConvNode[] }>(`${body.pageId}/conversations`, {
      access_token: body.pageAccessToken,
      fields: 'id,updated_time,participants{id,name},messages.limit(25){id,message,created_time,from}',
      limit: '50',
    })

    let count = 0
    for (const conv of convs.data ?? []) {
      const customer = conv.participants?.data.find((p) => p.id !== body.pageId)
      if (!customer) continue
      const messages = (conv.messages?.data ?? [])
        .slice()
        .reverse()
        .map((m) => ({
          sender: m.from?.id === body.pageId ? 'bot' : 'customer',
          message: m.message ?? '',
          timestamp: m.created_time,
        }))

      const { error } = await supabase
        .from('ai_conversations')
        .upsert(
          {
            psid: customer.id,
            page_id: body.pageId!,
            customer_name: customer.name ?? null,
            conversation: messages,
            updated_at: conv.updated_time,
          },
          { onConflict: 'psid' },
        )
      if (!error) count++
    }

    return jsonResponse({ ok: true, count }, { origin })
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, { status: 500, origin })
  }
})
