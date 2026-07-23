import type { Order, Conversation, Message, Product } from '@/types'

const TN_GOVERNORATES = [
  'Tunis','Ariana','Ben Arous','Manouba','Nabeul','Zaghouan','Bizerte',
  'Beja','Jendouba','Le Kef','Kef','Siliana','Sousse','Monastir','Mahdia',
  'Sfax','Kairouan','Kasserine','Sidi Bouzid','Gabes','Gabès','Medenine',
  'Médenine','Tataouine','Gafsa','Tozeur','Kebili','Kébili',
]

const ALIAS: Record<string, string> = {
  'kef': 'Le Kef', 'elkef': 'Le Kef', 'el kef': 'Le Kef',
  'gabès': 'Gabes', 'gabes': 'Gabes',
  'médenine': 'Medenine', 'medenine': 'Medenine',
  'kébili': 'Kebili', 'kebili': 'Kebili',
  'béja': 'Beja',
  'aryana': 'Ariana', "l'ariana": 'Ariana',
  'bnarous': 'Ben Arous', 'benarous': 'Ben Arous',
}

export function detectGovernorate(address: string | null | undefined): string | null {
  if (!address) return null
  const lc = String(address).toLowerCase().trim()
  if (ALIAS[lc]) return ALIAS[lc]
  for (const [k, v] of Object.entries(ALIAS)) {
    if (lc.includes(k)) return v
  }
  for (const g of TN_GOVERNORATES) {
    if (lc.includes(g.toLowerCase())) {
      if (g === 'Kef') return 'Le Kef'
      if (g === 'Gabès') return 'Gabes'
      if (g === 'Médenine') return 'Medenine'
      if (g === 'Kébili') return 'Kebili'
      return g
    }
  }
  return null
}

export function mapProduct(p: any): Product {
  const price = parseFloat(p.price) || 0
  const original = parseFloat(p.original_price) || 0
  return {
    id: String(p.id),
    pageId: p.page_id ? String(p.page_id) : null,
    sku: p.ref_code ?? `P${p.id}`,
    name: p.name ?? '—',
    category: p.category ?? 'Autres',
    brand: p.brand ?? null,
    price,
    originalPrice: original > price ? original : null,
    costPrice: p.cost_price != null ? (parseFloat(p.cost_price) || null) : null,
    inStock: p.in_stock !== false,
    stockQty: p.stock_qty != null ? (parseInt(p.stock_qty, 10) ?? null) : null,
    lowStockThreshold: parseInt(p.low_stock_threshold, 10) || 3,
    image: p.image_url ?? p.image ?? null,
    description: p.description ?? null,
  }
}

export function mapOrder(
  raw: any,
  pageNameById: Record<string, string> = {},
  nameByPsid: Record<string, string> = {},
): Order {
  const productNames = (raw.product_name || raw.products || raw.product || '').toString()
  const subtotal = parseFloat(raw.subtotal) || 0
  const fee = parseFloat(raw.delivery_fee) || (subtotal > 0 ? 7 : 0)
  const total = parseFloat(raw.total_amount) || (subtotal + fee) || parseFloat(raw.price) || 0

  const status = (() => {
    // Prefer the COD lifecycle column; confirmation_status is the legacy field.
    const s = raw.status ?? raw.confirmation_status
    const KNOWN = ['confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'paid', 'returned', 'cancelled', 'pending']
    if (KNOWN.includes(s)) return s
    return 'pending'
  })() as Order['status']

  const firstName = raw.first_name ?? null
  const lastName = raw.last_name ?? null
  // Prefer the Messenger-resolved name (nameByPsid) so Orders/Clients show the
  // SAME name as the Messenger section, then fall back to extraction fields.
  const customerName =
    nameByPsid[String(raw.psid)] ||
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    raw.customer_name ||
    null

  const address = raw.address ?? null
  const city = raw.city ?? null
  const pageId = raw.page_id ? String(raw.page_id) : null
  const quantity = raw.quantity ?? raw.qty
  const qtyNum = typeof quantity === 'number' ? quantity : (parseInt(quantity, 10) || null)

  return {
    id: String(raw.id ?? `ord-${raw.psid ?? 'x'}`),
    psid: raw.psid ? String(raw.psid) : null,
    customerName,
    customerFirstName: firstName,
    customerLastName: lastName,
    customerPhone: raw.phone ?? raw.customer_phone ?? null,
    customerEmail: raw.email ?? raw.customer_email ?? null,
    address,
    city,
    governorate: detectGovernorate(address ?? raw.governorate ?? city),
    product: productNames || null,
    quantity: qtyNum,
    price: parseFloat(raw.price) || 0,
    subtotal: subtotal || (parseFloat(raw.price) || 0),
    deliveryFee: fee,
    totalAmount: total,
    notes: raw.notes ?? raw.note ?? raw.comment ?? null,
    status,
    riskScore: typeof raw.risk_score === 'number' ? raw.risk_score : (parseInt(raw.risk_score, 10) || null),
    pageId,
    pageName: pageId ? (pageNameById[pageId] ?? `Page ${pageId.slice(-6)}`) : null,
    createdAt: raw.created_at ?? raw.order_date ?? new Date().toISOString(),
    updatedAt: raw.updated_at ?? null,
  }
}

export function mapConversation(
  c: any,
  pageNameById: Record<string, string> = {},
  nameByPsid: Record<string, string> = {},
): Conversation {
  const messages: any[] = Array.isArray(c.conversation) ? c.conversation : []
  const last = messages[messages.length - 1]
  const status = c.status === 'closed' ? 'completed'
               : c.status === 'human' ? 'human'
               : c.status === 'escalated' ? 'escalated'
               : 'open'

  const psid = String(c.psid)
  const pageId = c.page_id ? String(c.page_id) : null

  // Name preference: real name from row → messenger_users directory → PSID fallback.
  // "Client 700001" / "User XXX" style placeholders count as missing so the
  // directory gets a chance to provide the real value.
  const rawName = c.customer_name ? String(c.customer_name).trim() : ''
  const isPlaceholder = /^(client|user|utilisateur)\s+\d+$/i.test(rawName)
  const customerName =
    (!isPlaceholder && rawName) ||
    nameByPsid[psid] ||
    (psid ? `Client ${psid.slice(-6)}` : null)

  const pageName = pageId
    ? (pageNameById[pageId] ?? `Page ${pageId.slice(-6)}`)
    : null

  return {
    id: `conv-${psid}`,
    psid,
    pageId,
    customerName,
    pageName,
    status: status as Conversation['status'],
    lastMessage: (last ? messagePreview(last) : '') || c.last_message || '',
    lastActive: c.updated_at ?? c.created_at ?? new Date().toISOString(),
    tags: Array.isArray(c.tags) ? c.tags : [],
  }
}

const ATT_TYPES = new Set(['image', 'audio', 'video', 'file', 'sticker'])

function normalizeAttachments(raw: any): Message['attachments'] {
  if (!Array.isArray(raw)) return undefined
  const out = raw
    .map((a) => ({
      type: ATT_TYPES.has(String(a?.type)) ? a.type : 'file',
      url: typeof a?.url === 'string' ? a.url : (typeof a?.payload?.url === 'string' ? a.payload.url : ''),
    }))
    .filter((a) => a.url)
  return out.length ? (out as Message['attachments']) : undefined
}

export function messagePreview(m: any): string {
  const text = (m?.message ?? '').toString().trim()
  if (text) return text
  const atts = normalizeAttachments(m?.attachments)
  if (atts?.length) {
    const url = atts[0].url
    if (/facebook\.com\/reel/i.test(url)) return '🎬 Reel Facebook'
    if (/fb\.watch/i.test(url) || /facebook\.com\/(watch|videos)/i.test(url)) return '🎥 Vidéo Facebook'
    if (/facebook\.com\/(story|permalink|posts|share)/i.test(url)) return '📄 Publication Facebook'
    switch (atts[0].type) {
      case 'image':
      case 'sticker': return '📷 Photo'
      case 'audio':   return '🎤 Message vocal'
      case 'video':   return '🎥 Vidéo'
      default:        return '📎 Fichier'
    }
  }
  if (m?.referral) return '📢 Publicité Facebook'
  return ''
}

export function extractMessages(c: any): Message[] {
  const messages: any[] = Array.isArray(c.conversation) ? c.conversation : []
  return messages.map((m, i) => {
    const s = String(m.sender ?? '').toLowerCase()
    const from: Message['from'] =
      s === 'human' || s === 'agent' ? 'human'
      : s === 'customer' || s === 'user' ? 'customer'
      : 'bot' // bot, assistant, ai, system, or anything else → bot side
    const referral = m.referral
      ? {
          adId: m.referral.adId ?? m.referral.ad_id ?? null,
          ref: m.referral.ref ?? null,
          source: m.referral.source ?? null,
          title: m.referral.title ?? m.referral.ads_context_data?.ad_title ?? null,
          image: m.referral.image ?? m.referral.ads_context_data?.photo_url ?? null,
        }
      : undefined
    return {
      id: `m-${c.psid}-${i}`,
      conversationId: `conv-${c.psid}`,
      from,
      text: m.message ?? '',
      at: m.timestamp ?? c.updated_at ?? c.created_at ?? new Date().toISOString(),
      attachments: normalizeAttachments(m.attachments),
      referral,
    }
  })
}
