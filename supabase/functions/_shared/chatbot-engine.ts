// ECHOTECH Messenger chatbot engine — migrated from the n8n workflow
// "ECHOTECH Messenger Chatbot — FIXED" (id IMK6SdkEikcscpQjbBo2m).
//
// Architecture (per incoming customer message, run in background via waitUntil):
//   gates (key / page / chatbot active / not escalated)
//   → debounce (~15s, replaces n8n's message_buffer + Wait 20s)
//   → media derivation (voice → Whisper, image → GPT-4o analyzer with SKU output)
//   → moderation agent  (human_required | continue)          [LLM 1]
//   → escalation path: deterministic Derja template + escalated_psids
//   → load the page's inventory (only in-stock products can be sold/quoted)
//   → order-data extraction agent (name/phone/address/product) [LLM 2]
//   → completeness check → finalize order (customer_orders + confirmed phrase)
//   → CAG routing agent (next_step truth table)               [LLM 3]
//   → deterministic next_step → locked-phrase mapper (no LLM paraphrase risk)
//   → send via the page's stored (long-lived) token + persist to ai_conversations
//
// Intentional fixes vs n8n: escalated customers get silence (gate actually wired),
// conversations are NOT deleted on order completion (status='completed' instead),
// page token comes from the pages table (n8n had an expired token hardcoded).
//
// Inventory-driven (added): the catalogue, prices, availability and product
// detection all come from the page's `products` rows. Out-of-stock items are
// never offered; edited prices are quoted live. The customer-facing Derja is
// still the locked, reviewed phrasing — we rebuild it from the page's inventory
// by slicing the connective tokens out of the locked phrases (see LP below), so
// no new Arabic is ever authored and the default catalogue is byte-identical.

import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.1'
import {
  MODERATION_SYSTEM,
  EXTRACTION_SYSTEM,
  CAG_SYSTEM,
  IMAGE_ANALYZER_PROMPT,
  PHRASES,
  PRODUCT_PRICE_TEMPLATE,
  TOTAL_TEMPLATE,
  ESCALATION_TEMPLATES,
} from './chatbot-prompts.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const OPENAI_KEY = Deno.env.get('OPENAI_API_KEY') ?? ''
const CHAT_MODEL = Deno.env.get('OPENAI_CHAT_MODEL') ?? 'gpt-4.1'
const VISION_MODEL = Deno.env.get('OPENAI_VISION_MODEL') ?? 'gpt-4o'
const EMBED_MODEL = Deno.env.get('OPENAI_EMBED_MODEL') ?? 'text-embedding-3-small' // 1536-dim, matches ragtunisian
const DEBOUNCE_MS = Number(Deno.env.get('CHATBOT_DEBOUNCE_MS') ?? '15000')
const GRAPH = 'https://graph.facebook.com/v21.0'

// Canonical names + default prices for the built-in ECHOTECH catalogue. These are
// the FALLBACK used only when a page has no linked inventory rows yet; once the
// merchant links products in the CRM, the DB drives everything.
const AIRPODS = 'Airpods A9 Pro'
const CABLE = 'Câble 4 en 1'
const CAMERA = 'Caméra Ampoule de Surveillance 360°'
const PRICES: Record<string, number> = { [AIRPODS]: 29.9, [CABLE]: 15, [CAMERA]: 55 }
const DELIVERY_FEE = 7

// ── page inventory (catalogue) ──────────────────────────────────────────────
interface CatalogItem {
  name: string          // canonical display name (SKU-mapped for known products)
  sku: string | null
  category: string | null
  price: number
  description: string | null
  inStock: boolean
}
interface PageCatalog {
  all: CatalogItem[]
  inStock: CatalogItem[]
  match(text: string, opts?: { includeOutOfStock?: boolean }): CatalogItem[]
  priceOf(name: string): number | null
}

// SKU → canonical name, so the DB's stored names (which can be mojibake) still
// key into the locked-phrase aliases/colours for the known ECHOTECH products.
const CANON_BY_SKU: Record<string, string> = { A9PRO: AIRPODS, CBL4EN1: CABLE, AMPCAM360: CAMERA }

// Slang/keyword aliases the customer may use, per canonical product.
const ALIAS_KEYWORDS: Record<string, string[]> = {
  [AIRPODS]: ['airpod', 'kit', 'keet', 'a9', 'ecouteur', 'écouteur', 'casque', 'سماع'],
  [CABLE]: ['cable', 'câble', 'cabl', '4 en 1', '4en1', 'chargeur', 'fil', 'usb', 'lightning', 'type-c', 'كابل', 'شاحن'],
  [CAMERA]: ['camera', 'caméra', 'ampoule', 'lmba', '360', 'surveillance', 'كاميرا', 'لمبة', 'مراقب'],
}

const DEFAULT_CATALOG: CatalogItem[] = [
  { name: AIRPODS, sku: 'A9PRO', category: 'Earphones', price: PRICES[AIRPODS], description: null, inStock: true },
  { name: CABLE, sku: 'CBL4EN1', category: 'Accessories', price: PRICES[CABLE], description: null, inStock: true },
  { name: CAMERA, sku: 'AMPCAM360', category: 'Smart Home', price: PRICES[CAMERA], description: null, inStock: true },
]

// Repair names stored as UTF-8 bytes reinterpreted as latin1 (mojibake).
// Charcode-based detection (no high-char regex): all chars must be single-byte,
// with at least one 0xC2/0xC3 lead byte followed by a 0x80-0xBF continuation.
function demojibake(s: string): string {
  if (!s) return s
  const codes = [...s].map((c) => c.charCodeAt(0))
  if (codes.some((cc) => cc > 0xff)) return s
  const telltale = codes.some((cc, i) => (cc === 0xc2 || cc === 0xc3) && codes[i + 1] >= 0x80 && codes[i + 1] <= 0xbf)
  if (!telltale) return s
  try {
    const dec = new TextDecoder('utf-8', { fatal: false }).decode(Uint8Array.from(codes))
    return dec || s
  } catch {
    return s
  }
}

function canonName(sku: string | null, name: string): string {
  const key = (sku ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (CANON_BY_SKU[key]) return CANON_BY_SKU[key]
  return demojibake(name ?? '').trim() || name || 'produit'
}

function nameTokens(name: string): string[] {
  return demojibake(name)
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ؀-ۿ]+/i)
    .filter((w) => w.length >= 4)
}

function itemMatches(text: string, item: CatalogItem): boolean {
  const s = text.toLowerCase()
  const aliases = ALIAS_KEYWORDS[item.name]
  if (aliases && aliases.some((a) => s.includes(a))) return true
  const sku = (item.sku ?? '').toLowerCase()
  if (sku.length >= 3 && s.includes(sku)) return true
  const canon = item.name.toLowerCase()
  if (canon && s.includes(canon)) return true
  if (!aliases) {
    for (const tok of nameTokens(item.name)) if (s.includes(tok)) return true
  }
  return false
}

// A product is only offerable when it is in stock AND has a real price —
// a 0/NaN price is a data-entry error, not a free product.
const sellable = (i: CatalogItem) => i.inStock && i.price > 0

function buildCatalog(items: CatalogItem[]): PageCatalog {
  const inStock = items.filter(sellable)
  return {
    all: items,
    inStock,
    match(text, opts) {
      const pool = opts?.includeOutOfStock ? items : inStock
      const hits: CatalogItem[] = []
      for (const item of pool) if (itemMatches(text, item)) hits.push(item)
      return hits
    },
    priceOf(name) {
      const hit = items.find((i) => i.name === name)
      return hit ? hit.price : null
    },
  }
}

// The one page whose empty inventory may legitimately fall back to the built-in
// ECHOTECH catalogue. Every OTHER page with no product rows sells NOTHING.
const ECHOTECH_PAGE_ID = '529215510280940'

async function loadCatalog(sb: SupabaseClient, pageId: string): Promise<PageCatalog> {
  const { data, error } = await sb
    .from('products')
    .select('name,ref_code,category,price,original_price,in_stock,description')
    .eq('page_id', pageId)
    .order('id') // deterministic catalogue order across calls
  if (error) {
    // Fail SAFE: a read error must never invent inventory — sell nothing this
    // turn (catalogBrief says "do not sell", no order can be finalized).
    console.error('[chatbot] loadCatalog failed:', error.message)
    return buildCatalog([])
  }
  const rows = data ?? []
  // Legacy fallback for the original ECHOTECH page only; any other page with
  // zero linked products must not inherit ECHOTECH's catalogue.
  if (!rows.length) {
    return buildCatalog(pageId === ECHOTECH_PAGE_ID ? DEFAULT_CATALOG.map((x) => ({ ...x })) : [])
  }
  const items: CatalogItem[] = rows.map((r: Record<string, unknown>) => ({
    name: canonName((r.ref_code as string) ?? null, (r.name as string) ?? ''),
    sku: (r.ref_code as string) ?? null,
    category: (r.category as string) ?? null,
    price: parseFloat(String(r.price)) || 0,
    description: (r.description as string) ?? null,
    inStock: r.in_stock !== false,
  }))
  return buildCatalog(items)
}

// ── locked-phrase token derivation ──────────────────────────────────────────
// Slice the connective tokens out of the locked catalogue/multi phrases using
// only Latin anchors (product names, price digits) + the Arabic-comma code point
// (U+060C). Rebuilding from these tokens keeps the default catalogue byte-identical
// to the reviewed Derja and diverges only when the merchant edits stock/prices.
function _between(s: string, startAfter: string, endBefore: string, from = 0): string {
  const a = s.indexOf(startAfter, from)
  if (a < 0) return ''
  const b = s.indexOf(endBefore, a + startAfter.length)
  if (b < 0) return ''
  return s.slice(a + startAfter.length, b)
}

const LP = (() => {
  const C = PHRASES.CATALOGUE
  const iA = C.indexOf(AIRPODS)
  const PREFIX = iA > 0 ? C.slice(0, iA) : '' //  "…عنا "
  const PRICE_LEAD = _between(C, AIRPODS, '29.9') //  " بـ "
  const afterA = _between(C, '29.9', CABLE) //  " دينار، "
  const ci = [...afterA].findIndex((c) => c.charCodeAt(0) === 0x060c)
  const UNIT = ci >= 0 ? afterA.slice(0, ci) : afterA //  " دينار"
  const SEP = ci >= 0 ? afterA.slice(ci) : '' //  "، "
  const afterB = _between(C, '15', CAMERA, C.indexOf(CABLE)) //  " دينار، و "
  const AND = afterB.length > afterA.length ? afterB.slice(afterA.length) : '' //  "و "
  const lu = C.lastIndexOf(UNIT)
  const SUFFIX = lu >= 0 ? C.slice(lu + UNIT.length) : '' //  "، شنو يعجبك؟"
  const NF = PHRASES.NOT_FOUND
  const nfIdx = PREFIX ? NF.indexOf(PREFIX) : -1
  const NF_PREFIX = nfIdx > 0 ? NF.slice(0, nfIdx) : '' //  "هذا ما عندناش، "
  const NF_BARE = SEP && NF_PREFIX.endsWith(SEP) ? NF_PREFIX.slice(0, -SEP.length) : NF_PREFIX.trim()
  const M = PHRASES.MULTI_ALL3
  const PLUS = _between(M, UNIT, CABLE, M.indexOf(AIRPODS)) //  " + "
  const MID = _between(M, '55' + UNIT, '106.9') //  " + توصيل 7 دينار = "
  const ti = M.indexOf('106.9')
  const END = ti >= 0 ? M.slice(ti + '106.9'.length) : '' //  " دينار في المجموع، …"
  const ok = !!(PREFIX && PRICE_LEAD && UNIT && SEP && AND && SUFFIX && NF_PREFIX && NF_BARE && PLUS && MID && END)
  return { PREFIX, PRICE_LEAD, UNIT, SEP, AND, SUFFIX, NF_PREFIX, NF_BARE, PLUS, MID, END, ok }
})()

function fmtPrice(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '')
}
function itemSeg(i: CatalogItem): string {
  return `${i.name}${LP.PRICE_LEAD}${fmtPrice(i.price)}${LP.UNIT}`
}
function catalogueList(items: CatalogItem[]): string {
  const segs = items.map(itemSeg)
  if (segs.length === 1) return segs[0]
  return segs.slice(0, -1).join(LP.SEP) + LP.SEP + LP.AND + segs[segs.length - 1]
}
// Build the catalogue message from the page's in-stock products. Falls back to
// the reviewed literal phrase if token derivation ever fails (stable phrases →
// never in practice) so no broken Arabic can be emitted.
function catalogueMsg(cat: PageCatalog): string {
  if (!cat.inStock.length) return PHRASES.NO_PRODUCT
  if (!LP.ok) return PHRASES.CATALOGUE
  return LP.PREFIX + catalogueList(cat.inStock) + LP.SUFFIX
}
function notFoundMsg(cat: PageCatalog): string {
  if (!LP.ok) return PHRASES.NOT_FOUND
  if (!cat.inStock.length) return LP.NF_BARE
  return LP.NF_PREFIX + catalogueMsg(cat)
}
function multiMsg(items: CatalogItem[]): string {
  if (!LP.ok) return PHRASES.MULTI_ALL3
  const total = items.reduce((s, i) => s + i.price, 0) + DELIVERY_FEE
  const body = items.map(itemSeg).join(LP.PLUS)
  return body + LP.MID + fmtPrice(total) + LP.END
}

// Plain-English catalogue brief injected into the extraction/CAG agent prompts so
// they only recognise/route the page's actual in-stock products.
function catalogBrief(catalog: PageCatalog): string {
  if (!catalog.inStock.length) {
    return 'No products are currently in stock for this page. Do not sell, offer or quote ANYTHING. This overrides any product list mentioned in your instructions.'
  }
  const lines = catalog.inStock.map((i) => `- ${i.name}${i.sku ? ` (SKU ${i.sku})` : ''} — ${fmtPrice(i.price)} DT`)
  const oos = catalog.all.filter((i) => !sellable(i))
  const oosLine = oos.length ? `\nOUT OF STOCK — never offer or sell: ${oos.map((i) => i.name).join(', ')}` : ''
  return `AVAILABLE PRODUCTS FOR THIS PAGE — this list OVERRIDES any product list mentioned in your instructions; only these exact products may be sold/quoted:\n${lines.join('\n')}${oosLine}`
}

interface ConvMsg {
  sender: string
  message: string
  timestamp?: string
  attachments?: { type: string; url: string }[]
  referral?: Record<string, unknown>
}

export interface ChatbotEvent {
  psid: string
  page_id: string
  timestamp: string
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ── OpenAI ────────────────────────────────────────────────────────────────────
async function chat(
  system: string,
  user: unknown,
  opts: { json?: boolean; model?: string } = {},
): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model ?? CHAT_MODEL,
      temperature: 0,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  })
  const j = await res.json()
  if (j.error) throw new Error(`openai: ${j.error.message}`)
  return String(j.choices?.[0]?.message?.content ?? '').trim()
}

async function transcribeAudio(url: string): Promise<string | null> {
  try {
    const audio = await fetch(url)
    if (!audio.ok) return null
    const blob = await audio.blob()
    const form = new FormData()
    form.append('file', blob, 'voice.mp4')
    form.append('model', 'whisper-1')
    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${OPENAI_KEY}` },
      body: form,
    })
    const j = await res.json()
    return typeof j.text === 'string' && j.text.trim() ? j.text.trim() : null
  } catch {
    return null
  }
}

async function analyzeImage(url: string): Promise<string | null> {
  try {
    return await chat(
      IMAGE_ANALYZER_PROMPT,
      [
        { type: 'text', text: 'Analyze this customer image per your instructions.' },
        { type: 'image_url', image_url: { url } },
      ],
      { model: VISION_MODEL },
    )
  } catch {
    return null
  }
}

// ── RAG continuous learning ─────────────────────────────────────────────────
// Embeds real Messenger dialogues (customer + assistant + human "vendor" turns)
// into the ragtunisian vector store so retrieval improves from live chats.
async function embedText(text: string): Promise<number[] | null> {
  if (!OPENAI_KEY) return null
  try {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${OPENAI_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: EMBED_MODEL, input: text.slice(0, 8000) }),
    })
    const j = await res.json()
    const emb = j.data?.[0]?.embedding
    return Array.isArray(emb) ? emb : null
  } catch {
    return null
  }
}

export async function learnFromConversation(
  sb: SupabaseClient,
  psid: string,
  pageId: string,
  conv: ConvMsg[],
  kind: 'order' | 'escalation' | 'sweep',
): Promise<boolean> {
  if (!OPENAI_KEY) return false
  const lines = conv
    .filter((m) => m.message && !/HUMAN_SUPPORT_REQUIRED|ORDER_COMPLETED/i.test(m.message))
    .map((m) => {
      const who = m.sender === 'customer' ? 'Client'
        : (m.sender === 'human' || m.sender === 'agent') ? 'Vendeur'
        : 'Assistant'
      return `${who}: ${m.message}`
    })
  if (lines.length < 2) return false
  const content = `Conversation Messenger ECHOTECH (${kind}) — dialogue réel client / vendeur:\n` + lines.join('\n')
  const embedding = await embedText(content)
  if (!embedding) return false
  // Keep one up-to-date learning doc per conversation.
  await sb.from('ragtunisian').delete().eq('source', 'messenger-live').filter('metadata->>psid', 'eq', psid)
  const { error } = await sb.from('ragtunisian').insert({
    content,
    embedding: JSON.stringify(embedding), // pgvector accepts the "[...]" literal
    metadata: { psid, page_id: pageId, kind, lang: 'derja' },
    source: 'messenger-live',
    chunk_index: 0,
  })
  return !error
}

// ── text utilities ────────────────────────────────────────────────────────────
const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
}
const latinDigits = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d] ?? d)

function validPhone(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null
  let d = latinDigits(String(raw)).replace(/\D/g, '').replace(/^00/, '')
  // Only strip a country code when it is actually a PREFIX on a longer number —
  // never from an already-8-digit number that happens to start with 216.
  if (d.length === 11 && d.startsWith('216')) d = d.slice(3)
  return d.length === 8 ? d : null
}

const hasUrl = (s: string) =>
  /(https?:\/\/|www\.)/i.test(s) ||
  /\.(com|tn|fr|net|org|io|store|shop|ma|dz)\b/i.test(s) ||
  /(tiktok|instagram|aliexpress|shein|fb\.me|fb\.watch|wa\.me|youtu\.be|bit\.ly|tinyurl|amazon)/i.test(s)

// Map a raw product string (from the LLM) to the page's in-stock canonical names,
// joined with " + " for multi-product. Out-of-stock / unknown products → null, so
// an order can never be finalised with something the page doesn't actually sell.
function normalizeProduct(raw: unknown, catalog: PageCatalog): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const seen = new Set<string>()
  const names: string[] = []
  for (const hit of catalog.match(raw)) {
    if (seen.has(hit.name)) continue
    seen.add(hit.name)
    names.push(hit.name)
  }
  return names.length ? names.join(' + ') : null
}

const lastCustomerText = (conv: ConvMsg[]): string =>
  [...conv].reverse().find((m) => m.sender === 'customer')?.message ?? ''

const slimConv = (conv: ConvMsg[], n = 30) =>
  conv.slice(-n).map((m) => ({ sender: m.sender, message: m.message }))

// After an order is confirmed, the CONFIRMED phrase is the last thing the bot
// sent. Everything after it is a NEW session — the extraction/routing agents
// must only see that slice, otherwise they re-extract the finished order from
// history and the bot re-confirms it on every later "thanks"/greeting.
function activeConversation(conv: ConvMsg[]): ConvMsg[] {
  for (let i = conv.length - 1; i >= 0; i--) {
    const m = conv[i]
    if (m.sender === 'assistant' && m.message === PHRASES.CONFIRMED) return conv.slice(i + 1)
  }
  return conv
}

// ── escalation (deterministic — templates extracted from the n8n prompt) ─────
function classifyEscalation(text: string): keyof typeof ESCALATION_TEMPLATES {
  const s = latinDigits(text.toLowerCase())
  const hit = (words: string[]) => words.some((w) => s.includes(w))
  if (validPhone(text)) return 'numberGiven'
  if (hit(['nik', 'nmnayek', 'manyouk', 'miboun', 'zeb', 'zbz', 'daldoul', 'tabbon', 'kosom', '9a7ba', 'k7ba', 'kahba', 'halouf', '3asba', 'bhim', 'kelb', '7mar', 'hmar', '5ra', 'khra', 'fa9es', 'bouhouli', 'fuck', 'putain', 'salope', 'connard', 'merde', 'bitch', 'shit', 'barra', 'skout', 'ekhras', '5rass'])) return 'abuse'
  if (hit(['flousi', 'floussi', 'rembours', 'refund', 'nrjja3', 'nrod', 'money back'])) return 'refund'
  if (hit(['8achit', 'ghach', 'arnaq', 'scam', 'kdheb', 'kdhb', 'sara9', 'sra9'])) return 'fraud'
  if (hit(['ma3jb', 'ma3jeb', 'e3jebnich', 'khayeb', 'khayba', 'déçu', 'decu', 'ma5ib', 'ekhib', 'makhdemch', 'ma5demch', 'mabsout', 'menich razi', 'mkasser', 'tkasret'])) return 'dissatisfaction'
  if (hit(['batalt', 'battalt', 'btalt', 'annul', 'ma3adch', 'man7ebech', 'ne7i', 'nbattal', 'nbattel', 'baddalt', 'ye5lass', 'yekhlas', 'cancel'])) return 'cancel'
  if (hit(['nahki m3a', 'chkhass', 'insen', 'robot', 'human', 'agent', 'responsable', 'mas2oul', 'manager', 'patron'])) return 'human'
  return 'outOfScope'
}

// ── next_step → locked phrase (deterministic replacement for the RAG agent) ──
interface CagOut {
  first_name?: string | null
  phone?: string | null
  address?: string | null
  product?: string | null
  next_step?: string
  known_price?: number | null
  total_with_delivery?: number | null
}

function partialAsk(k: { name: boolean; phone: boolean; region: boolean }): string {
  if (!k.name && !k.phone && !k.region) return PHRASES.ASK_ALL3
  if (k.name && !k.phone && !k.region) return PHRASES.ASK_PHONE_REGION
  if (!k.name && k.phone && !k.region) return PHRASES.ASK_NAME_REGION
  if (!k.name && !k.phone && k.region) return PHRASES.ASK_NAME_PHONE
  if (k.name && k.phone && !k.region) return PHRASES.ASK_REGION
  if (k.name && !k.phone && k.region) return PHRASES.ASK_PHONE
  if (!k.name && k.phone && k.region) return PHRASES.ASK_NAME
  return 'FORWARD_TO_ORDER'
}

function fillTemplate(tpl: string, product: string, price: number, total?: number): string {
  return tpl
    .replaceAll('{P}', product)
    .replaceAll('{PRICE}', fmtPrice(price))
    .replaceAll('{TOTAL}', fmtPrice(total ?? price + DELIVERY_FEE))
}

function mapNextStep(cag: CagOut, latestText: string, catalog: PageCatalog): string | null {
  const step = (cag.next_step ?? '').trim()
  const known = {
    name: !!cag.first_name,
    phone: !!validPhone(cag.phone ?? null),
    region: !!cag.address,
  }
  const product = normalizeProduct(cag.product, catalog)

  // Which of THIS page's products does the turn refer to, split by availability?
  // Prefer the LLM-extracted product (context-aware); scan the raw message ONLY
  // when extraction carries no product (the old detectProductFromText role) —
  // otherwise an incidental substring in a phone/address ('Rue 360') would
  // inflate the match set and mis-route a single-product buyer.
  const primary = (cag.product ?? '').trim()
  let refs = primary ? catalog.match(primary, { includeOutOfStock: true }) : []
  if (!refs.length) refs = catalog.match(latestText, { includeOutOfStock: true })
  const seen = new Set<string>()
  const inItems: CatalogItem[] = []
  const oosItems: CatalogItem[] = []
  for (const it of refs) {
    if (seen.has(it.name)) continue
    seen.add(it.name)
    ;(sellable(it) ? inItems : oosItems).push(it)
  }
  const single = inItems.length === 1 ? inItems[0] : null

  if (step === 'NO_REPLY' || step.includes('NO_REPLY')) return null
  if (step.includes('Greet')) return PHRASES.GREETING
  // "Save order" (sah7/confirm) must go through the completeness re-check, NOT
  // send the CONFIRMED phrase blindly — otherwise a customer who says "sah7"
  // before giving contact info gets a false confirmation and no order is saved.
  if (step.includes('Save order') || step.includes('confirmed phrase')) return 'FORWARD_TO_ORDER'
  if (step.includes('Reassure returns')) return PHRASES.RETURN_POLICY
  if (step.includes('black and white')) return PHRASES.COLOR_AIRPODS
  if (step.includes('only one color')) return PHRASES.COLOR_ONE

  // Multi-product: combined breakdown then contact ask. Only when the CAG routed
  // to the multi step AND the customer actually wants 2+ in-stock products.
  if (step.includes('then ask for name phone and region') && inItems.length >= 2) {
    return multiMsg(inItems)
  }

  // Single-product price/total (inventory price + delivery)
  if (step.includes('Calculate') && step.includes('delivery')) {
    if (inItems.length >= 2) return multiMsg(inItems)
    if (!single) return oosItems.length ? notFoundMsg(catalog) : catalogueMsg(catalog)
    return fillTemplate(TOTAL_TEMPLATE, single.name, single.price, single.price + DELIVERY_FEE)
  }
  if (step.includes('Reply with delivery cost')) return PHRASES.DELIVERY
  // Free-delivery ad objection: the n8n locked table has no dedicated phrase —
  // the delivery phrase (7 DT, paid on receipt) is the approved wording.
  if (step.includes('free delivery') || step.includes('marketing price reduction')) return PHRASES.DELIVERY

  if (step.includes('show 3 products')) return catalogueMsg(catalog)
  if (step.includes('show product price')) {
    if (inItems.length >= 2) return multiMsg(inItems)
    if (!single) return oosItems.length ? notFoundMsg(catalog) : catalogueMsg(catalog)
    return fillTemplate(PRODUCT_PRICE_TEMPLATE, single.name, single.price)
  }
  if (step.includes('not available') || step.includes('not found') || step.includes('offer the 3')) {
    return notFoundMsg(catalog)
  }
  if (step.includes('phone number again') || step.includes('invalid')) return PHRASES.INVALID_PHONE
  if (step.includes('product image') || step.includes('link detected')) {
    // Verify a real URL exists (the CAG sometimes misfires this)
    if (hasUrl(latestText)) return PHRASES.LINK_SENT
    return product ? partialAsk(known) : PHRASES.NO_PRODUCT
  }
  if (step.includes('Show order confirmation') || step.includes('all collected data')) return 'FORWARD_TO_ORDER'
  if (step.includes('Ask customer what they want')) return PHRASES.NO_PRODUCT

  // Partial-data rows
  if (step.includes('name, phone and region together') || step.includes('ALL THREE MISSING')) return PHRASES.ASK_ALL3
  if (step.includes('phone and region, name already known')) return PHRASES.ASK_PHONE_REGION
  if (step.includes('name and region, phone already known')) return PHRASES.ASK_NAME_REGION
  if (step.includes('name and phone, region already known')) return PHRASES.ASK_NAME_PHONE
  if (step.includes('region only') || step.includes('name and phone already known')) return PHRASES.ASK_REGION
  if (step.includes('phone number only') || step.includes('name and region already known')) return PHRASES.ASK_PHONE
  if (step.includes('name only') || step.includes('phone and region already known')) return PHRASES.ASK_NAME

  // Fallback mirrors the RAG agent's default behavior
  if (product) return partialAsk(known)
  if (oosItems.length) return notFoundMsg(catalog)
  return PHRASES.NO_PRODUCT
}

// ── persistence helpers ───────────────────────────────────────────────────────
async function appendAssistant(
  sb: SupabaseClient,
  psid: string,
  messages: string[],
  status?: string,
): Promise<void> {
  // Atomic server-side append (conversation || p_messages) so concurrent writes
  // don't clobber each other — see append_conversation() RPC.
  const now = new Date().toISOString()
  const arr = messages.map((m) => ({ sender: 'assistant', message: m, timestamp: now }))
  await sb.rpc('append_conversation', {
    p_psid: psid,
    p_messages: arr,
    p_last_message: messages[messages.length - 1],
    p_status: status ?? null,
  })
}

async function sendMessenger(pageToken: string, psid: string, text: string): Promise<void> {
  const res = await fetch(`${GRAPH}/me/messages?access_token=${encodeURIComponent(pageToken)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: psid },
      messaging_type: 'RESPONSE',
      message: { text },
    }),
  })
  const j = await res.json().catch(() => ({}))
  if (j.error) console.error('[chatbot] send failed:', j.error.message)
}

async function upsertExtraction(
  sb: SupabaseClient,
  psid: string,
  d: { first_name: string | null; phone: string | null; address: string | null; product: string | null },
): Promise<{ first_name: string | null; phone: string | null; address: string | null; product: string | null }> {
  // order_extractions.psid is BIGINT — PostgREST accepts the numeric string.
  const { data: rows } = await sb.from('order_extractions').select('*').eq('psid', psid).limit(1)
  const existing = rows?.[0]
  if (existing) {
    const upd: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (d.first_name) upd.first_name = d.first_name
    if (d.phone) upd.phone = d.phone
    if (d.address) upd.address = d.address
    if (d.product) upd.products = d.product
    await sb.from('order_extractions').update(upd).eq('psid', psid)
    return {
      first_name: d.first_name ?? existing.first_name ?? null,
      phone: d.phone ?? existing.phone ?? null,
      address: d.address ?? existing.address ?? null,
      product: d.product ?? (typeof existing.products === 'string' ? existing.products : null),
    }
  }
  await sb.from('order_extractions').insert({
    psid,
    first_name: d.first_name,
    phone: d.phone,
    address: d.address,
    products: d.product,
    confirmation_status: 'pending',
  })
  return d
}

async function finalizeOrder(
  sb: SupabaseClient,
  pageToken: string,
  psid: string,
  pageId: string,
  product: string,
  conv: ConvMsg[],
): Promise<void> {
  await sb.from('order_extractions').update({ confirmation_status: 'confirmed', updated_at: new Date().toISOString() }).eq('psid', psid)
  // One row per confirmed purchase so the CRM can count how many times a customer
  // bought each product (repeat-buyer / VIP detection).
  await sb.from('customer_orders').insert({ page_id: pageId, psid, product_name: product, order_date: new Date().toISOString() })
  // Keep the conversation for the CRM (n8n deleted it) — just mark completed.
  await appendAssistant(sb, psid, [PHRASES.CONFIRMED], 'completed')
  await sendMessenger(pageToken, psid, PHRASES.CONFIRMED)
  // Learn from this successful sale dialogue (no-op without an OpenAI key).
  await learnFromConversation(sb, psid, pageId, conv, 'order')
}

// ── main entry ────────────────────────────────────────────────────────────────
export async function runChatbot(evt: ChatbotEvent): Promise<string> {
  if (!OPENAI_KEY) return 'skip:no_openai_key'
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

  // Page + chatbot gates
  const { data: page } = await sb.from('pages').select('id,access_token,is_active,chatbot_id').eq('id', evt.page_id).maybeSingle()
  if (!page?.access_token || page.is_active === false) return 'skip:page_inactive'
  if (page.chatbot_id) {
    const { data: bot } = await sb.from('chatbots').select('is_active').eq('id', page.chatbot_id).maybeSingle()
    if (!bot?.is_active) return 'skip:chatbot_off'
  } else if (Deno.env.get('CHATBOT_ENABLED') !== '1') {
    return 'skip:not_enabled'
  }

  // Canary/test mode: when CHATBOT_TEST_PSIDS is set (comma-separated), the bot
  // ONLY talks to those PSIDs — every other customer gets silence. Unset the
  // secret to go fully live.
  const testPsids = (Deno.env.get('CHATBOT_TEST_PSIDS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (testPsids.length && !testPsids.includes(evt.psid)) return 'skip:not_test_psid'

  // Escalated customers are handled by a human — the bot stays silent.
  const { data: esc } = await sb.from('escalated_psids').select('psid').eq('psid', evt.psid).maybeSingle()
  if (esc) return 'skip:escalated'

  // Order state: once confirmed, never auto-finalize again (prevents the
  // re-confirm loop + unbounded product_name growth on later benign messages).
  const { data: ordRows } = await sb.from('order_extractions').select('confirmation_status').eq('psid', evt.psid).limit(1)
  const alreadyConfirmed = ordRows?.[0]?.confirmation_status === 'confirmed'

  // Debounce: wait, then only proceed if our message is still the newest.
  await sleep(DEBOUNCE_MS)
  const { data: row } = await sb.from('ai_conversations').select('conversation').eq('psid', evt.psid).maybeSingle()
  if (!row) return 'skip:no_conversation'
  const conv: ConvMsg[] = Array.isArray(row.conversation) ? row.conversation : []
  const lastCustomer = [...conv].reverse().find((m) => m.sender === 'customer')
  if (!lastCustomer || (lastCustomer.timestamp && lastCustomer.timestamp !== evt.timestamp)) return 'skip:superseded'

  // Media derivation: voice → transcript, image → analyzer output.
  // Used IN-MEMORY for the agents only — NOT written back to the DB, so a
  // message that arrives during transcription is never clobbered.
  let latestText = lastCustomer.message ?? ''
  if (lastCustomer.attachments?.length) {
    const derived: string[] = []
    for (const a of lastCustomer.attachments) {
      if (a.type === 'audio') {
        const t = await transcribeAudio(a.url)
        if (t) derived.push(t)
      } else if (a.type === 'image' || a.type === 'sticker') {
        const t = await analyzeImage(a.url)
        if (t) derived.push(t)
      }
    }
    if (derived.length) latestText = [latestText, ...derived].filter(Boolean).join('\n')
  }
  if (!latestText.trim()) return 'skip:empty'

  // Agents see only the CURRENT session (post last confirmation) with the
  // latest message's derived text substituted in — never the finished order.
  const active = activeConversation(conv).map((m) => ({ sender: m.sender, message: m.message }))
  if (active.length) active[active.length - 1] = { sender: lastCustomer.sender, message: latestText }
  const convJson = JSON.stringify(active.slice(-30))

  // 1) Moderation
  const verdict = (
    await chat(
      MODERATION_SYSTEM,
      `The customer's LATEST message is:\n${latestText}\n\nFull conversation history (JSON, context only):\n${convJson}`,
    )
  ).toLowerCase()

  if (verdict.includes('human_required')) {
    const category = classifyEscalation(latestText)
    const reply = ESCALATION_TEMPLATES[category]
    // Record WHY it escalated so the CRM Alerts page can filter by reason.
    await sb.from('escalated_psids').upsert({ psid: evt.psid, page_id: evt.page_id, escalated_at: new Date().toISOString(), reason: category }, { onConflict: 'psid' })
    // 'HUMAN_SUPPORT_REQUIRED' first: the CRM renders its takeover divider on it.
    await appendAssistant(sb, evt.psid, ['HUMAN_SUPPORT_REQUIRED', reply], 'escalated')
    await sendMessenger(page.access_token, evt.psid, reply)
    // Learn from this escalation dialogue (customer + any vendor turns present).
    await learnFromConversation(sb, evt.psid, evt.page_id, conv, 'escalation')
    return 'escalated'
  }

  // Per-page inventory: the bot only sells / quotes what THIS page stocks.
  const catalog = await loadCatalog(sb, evt.page_id)
  const brief = catalogBrief(catalog)

  // 2) Order-data extraction
  let extracted = { first_name: null as string | null, phone: null as string | null, address: null as string | null, product: null as string | null }
  try {
    const raw = await chat(
      EXTRACTION_SYSTEM,
      `${brief}\n\nExtract order data from the ENTIRE conversation below. Scan EVERY customer message. Return pure JSON only.\n\nConversation:\n${convJson}`,
      { json: true },
    )
    const j = JSON.parse(raw)
    extracted = {
      first_name: typeof j.first_name === 'string' && j.first_name.trim() ? j.first_name.trim() : null,
      phone: validPhone(j.phone),
      address: typeof j.address === 'string' && j.address.trim() ? j.address.trim() : null,
      product: normalizeProduct(j.product, catalog),
    }
  } catch (e) {
    console.error('[chatbot] extraction failed:', (e as Error).message)
  }
  const known = await upsertExtraction(sb, evt.psid, extracted)
  // The stored product may predate a stock change — re-validate against the
  // page's CURRENT in-stock inventory so an out-of-stock item is never sold.
  known.product = known.product ? normalizeProduct(known.product, catalog) : null

  // 3) Completeness → auto-finalize (same as n8n's "data completed?" switch).
  // Skip if this order was already confirmed — otherwise every later message
  // re-fires the confirmation.
  if (!alreadyConfirmed && known.first_name && known.phone && known.address && known.product) {
    await finalizeOrder(sb, page.access_token, evt.psid, evt.page_id, known.product, conv)
    return 'order_confirmed'
  }

  // 4) CAG routing
  const knownLines = [
    known.first_name ? `- First name: ${known.first_name}` : null,
    known.phone ? `- Phone number: ${known.phone}` : null,
    known.address ? `- Delivery address: ${known.address}` : null,
    known.product ? `- Product(s): ${known.product}` : null,
  ].filter(Boolean)
  const knownData = knownLines.length ? knownLines.join('\n') : 'No confirmed customer data yet.'

  let cag: CagOut = {}
  try {
    const raw = await chat(
      CAG_SYSTEM,
      `${brief}\n\nknown_data:\n${knownData}\n\nconversation (recent turns): ${JSON.stringify(active.slice(-10))}\n\nlast customer message: ${latestText}\n\nOutput ONLY the flat JSON object.`,
      { json: true },
    )
    cag = JSON.parse(raw)
  } catch (e) {
    console.error('[chatbot] CAG failed:', (e as Error).message)
    return 'error:cag'
  }
  // Trust our merged DB state over the model's mirror for the null-checks
  cag.first_name = cag.first_name ?? known.first_name
  cag.phone = cag.phone ?? known.phone
  cag.address = cag.address ?? known.address
  cag.product = cag.product ?? known.product

  // 5) Deterministic locked-phrase mapping
  const reply = mapNextStep(cag, latestText, catalog)
  if (reply === null) return 'no_reply'
  if (reply === 'FORWARD_TO_ORDER') {
    if (alreadyConfirmed) return 'skip:already_confirmed'
    const product = normalizeProduct(cag.product, catalog) ?? known.product
    if (product && cag.first_name && validPhone(cag.phone) && cag.address) {
      await upsertExtraction(sb, evt.psid, {
        first_name: cag.first_name ?? null,
        phone: validPhone(cag.phone),
        address: cag.address ?? null,
        product,
      })
      await finalizeOrder(sb, page.access_token, evt.psid, evt.page_id, product, conv)
      return 'order_confirmed'
    }
    // Not actually complete — ask for what's missing.
    const ask = partialAsk({ name: !!cag.first_name, phone: !!validPhone(cag.phone), region: !!cag.address })
    await appendAssistant(sb, evt.psid, [ask === 'FORWARD_TO_ORDER' ? PHRASES.ASK_ALL3 : ask])
    await sendMessenger(page.access_token, evt.psid, ask === 'FORWARD_TO_ORDER' ? PHRASES.ASK_ALL3 : ask)
    return 'replied'
  }

  await appendAssistant(sb, evt.psid, [reply])
  await sendMessenger(page.access_token, evt.psid, reply)
  return 'replied'
}
