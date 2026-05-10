export type OrderStatus =
  | 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'

export interface Order {
  id: string
  customerName: string | null
  customerPhone: string | null
  product: string | null
  price: number
  totalAmount: number
  status: OrderStatus
  pageId: string | null
  pageName: string | null
  governorate: string | null
  createdAt: string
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

export interface Message {
  id: string
  conversationId: string
  from: 'customer' | 'bot' | 'human'
  text: string
  at: string
}

export interface Product {
  id: string
  pageId: string | null
  sku: string
  name: string
  category: string
  price: number
  originalPrice: number | null
  inStock: boolean
  image: string | null
  description?: string | null
}

export interface DashboardStats {
  confirmedOrders: number
  totalConversations: number
  activeOrders: number
  totalRevenue: number
  conversionRate: number
}
