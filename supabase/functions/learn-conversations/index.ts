// Periodic RAG learner. Sweeps recently-updated Messenger conversations and
// embeds them into the ragtunisian vector store — capturing customer AND human
// "vendor" turns (incl. replies that arrive AFTER an escalation, which the
// message-driven engine never re-processes). Dormant until OPENAI_API_KEY is set.
//
// Invoked by pg_cron via the http extension every ~30 min. Protected by a shared
// secret (?secret= / x-learn-secret) so it can't be triggered anonymously.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import { learnFromConversation } from '../_shared/chatbot-engine.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const OPENAI_KEY = Deno.env.get('OPENAI_API_KEY') ?? ''
const LEARN_SECRET = Deno.env.get('LEARN_SECRET') ?? ''

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

Deno.serve(async (req: Request) => {
  if (!OPENAI_KEY) return json({ ok: false, skipped: 'no_openai_key' })

  const secret = new URL(req.url).searchParams.get('secret') ?? req.headers.get('x-learn-secret')
  if (LEARN_SECRET && secret !== LEARN_SECRET) return new Response('forbidden', { status: 403 })

  const windowMin = Number(new URL(req.url).searchParams.get('window') ?? '') || 120
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

  const since = new Date(Date.now() - windowMin * 60_000).toISOString()
  const { data, error } = await sb
    .from('ai_conversations')
    .select('psid,page_id,conversation,updated_at')
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(50)
  if (error) return json({ ok: false, error: error.message }, 500)

  let learned = 0
  for (const row of data ?? []) {
    const conv = Array.isArray((row as { conversation?: unknown }).conversation)
      ? ((row as { conversation: unknown[] }).conversation as never[])
      : []
    const ok = await learnFromConversation(sb, String(row.psid), String(row.page_id ?? ''), conv, 'sweep')
    if (ok) learned++
  }
  return json({ ok: true, scanned: (data ?? []).length, learned })
})
