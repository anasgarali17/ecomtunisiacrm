export type OrderStatus =
  | 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery'
  | 'delivered' | 'paid' | 'returned' | 'cancelled'

export interface Order {
  id: string
  psid: string | null
  customerName: string | null
  customerFirstName: string | null
  customerLastName: string | null
  customerPhone: string | null
  customerEmail: string | null
  address: string | null
  city: string | null
  governorate: string | null
  product: string | null
  quantity: number | null
  price: number
  subtotal: number
  deliveryFee: number
  totalAmount: number
  notes: string | null
  status: OrderStatus
  riskScore?: number | null
  pageId: string | null
  pageName: string | null
  createdAt: string
  updatedAt: string | null
}

export interface Conversation {
  id: string
  psid: string
  pageId: string | null
  customerName: string | null
  pageName: string | null
  status: 'open' | 'escalated' | 'human' | 'completed'
  lastMessage: string
  lastActive: string
  tags: string[]
}

export type AttachmentType = 'image' | 'audio' | 'video' | 'file' | 'sticker'

export interface MessageAttachment {
  type: AttachmentType
  url: string
}

export interface AdReferral {
  adId?: string | null
  ref?: string | null
  source?: string | null
  title?: string | null
  image?: string | null
}

export interface Message {
  id: string
  conversationId: string
  from: 'customer' | 'bot' | 'human'
  text: string
  at: string
  attachments?: MessageAttachment[]
  referral?: AdReferral | null
}

export interface Product {
  id: string
  pageId: string | null
  sku: string
  name: string
  category: string
  brand?: string | null
  price: number
  originalPrice: number | null
  costPrice?: number | null
  inStock: boolean
  stockQty?: number | null
  lowStockThreshold?: number
  image: string | null
  description?: string | null
}

export interface Chatbot {
  id: string
  ownerId: string | null
  name: string
  description: string | null
  systemPrompt: string | null
  language: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  pageCount?: number
}

export interface DashboardStats {
  confirmedOrders: number
  totalConversations: number
  activeOrders: number
  totalRevenue: number
  conversionRate: number
}
