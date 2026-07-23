# Supabase Edge Functions

Three functions that mirror the n8n webhooks the CRM currently calls:

| Function | Replaces n8n endpoint | What it does |
|---|---|---|
| `oauth-exchange` | `POST /webhook/oauth/exchange` | Exchanges a short-lived FB user token for a long-lived one, fetches the user's Pages, upserts them into `pages`. Public (no JWT). |
| `refresh-names` | `POST /webhook/names/refresh` | Refreshes page names and customer names via Graph API. Requires authenticated user JWT. |
| `backfill-conversations` | `POST /webhook/backfill/conversations` | Pulls the last 50 conversations of a page from Graph API into `ai_conversations`. Requires authenticated user JWT. |

## Prerequisites

```bash
npm i -g supabase            # or: scoop install supabase
supabase login
supabase link --project-ref gyeyzdjphxmqhttbjdwv
```

## Required secrets

Run once per project:

```bash
supabase secrets set FB_APP_ID=1263089435594208
supabase secrets set FB_APP_SECRET=<from Meta Developer Console → Settings → Basic → "App secret">
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are auto-injected by the runtime — no need to set them.

## Deploy

```bash
supabase functions deploy oauth-exchange
supabase functions deploy refresh-names
supabase functions deploy backfill-conversations
```

## Flip the CRM to use Edge Functions

Add to Vercel **and** to local `.env`:

```env
VITE_USE_EDGE_FUNCTIONS=1
```

Redeploy. The CRM's `meta-api.ts` will route to Edge Functions instead of n8n. To roll back, remove the var.

## Local testing

```bash
supabase functions serve oauth-exchange --env-file ./supabase/.env.local
```

Then POST to `http://localhost:54321/functions/v1/oauth-exchange`. Pass `Authorization: Bearer <anon-key>` header.

## Schema assumptions

These functions assume these columns exist (matches what the CRM reads):

- `pages` — `id` (text PK), `name`, `access_token`, `owner_fb_user_id`, `is_active`, `updated_at`, `subscribed_at`
- `ai_conversations` — `psid` (text PK), `page_id`, `customer_name`, `conversation` (jsonb), `updated_at`

If your `psid` is bigint (not text), cast appropriately in the upsert.
