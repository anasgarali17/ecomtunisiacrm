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
    price,
    originalPrice: original > price ? original : null,
    inStock: p.in_stock !== false,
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
    const s = raw.confirmation_status ?? raw.status
    if (s === 'confirmed' || s === 'delivered' || s === 'cancelled' || s === 'shipped' || s === 'processing') return s
    return 'pending'
  })() as Order['status']

  const firstName = raw.first_name ?? null
  const lastName = raw.last_name ?? null
  const customerName =
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    raw.customer_name ||
    nameByPsid[String(raw.psid)] ||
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
    pageId,
    pageName: pageId ? (pageNameById[pageId] ?? `Page ${pageId.slice(-6)}`) : null,
    createdAt: raw.created_at ?? raw.order_date ?? new Date().toISOString(),
    updatedAt: raw.updated_at ?? null,
  }
}

export function mapConversation(c: any, pageNameById: Record<string, string> = {}): Conversation {
  const messages: any[] = Array.isArray(c.conversation) ? c.conversation : []
  const last = messages[messages.length - 1]
  const status = c.status === 'closed' ? 'completed'
               : c.status === 'human' ? 'human'
               : c.status === 'escalated' ? 'escalated'
               : 'open'

  const psid = String(c.psid)
  const pageId = c.page_id ? String(c.page_id) : null
  const customerName = c.customer_name ?? (psid ? `Client ${psid.slice(-6)}` : null)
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
    lastMessage: last?.message ?? c.last_message ?? '',
    lastActive: c.updated_at ?? c.created_at ?? new Date().toISOString(),
    tags: Array.isArray(c.tags) ? c.tags : [],
  }
}

export function extractMessages(c: any): Message[] {
  const messages: any[] = Array.isArray(c.conversation) ? c.conversation : []
  return messages.map((m, i) => {
    const s = String(m.sender ?? '').toLowerCase()
    const from: Message['from'] =
      s === 'human' || s === 'agent' ? 'human'
      : s === 'customer' || s === 'user' ? 'customer'
      : 'bot' // bot, assistant, ai, system, or anything else → bot side
    return {
      id: `m-${c.psid}-${i}`,
      conversationId: `conv-${c.psid}`,
      from,
      text: m.message ?? '',
      at: m.timestamp ?? c.updated_at ?? c.created_at ?? new Date().toISOString(),
    }
  })
}
