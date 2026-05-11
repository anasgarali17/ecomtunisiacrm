import type { Order, Conversation, Message, Product, DashboardStats } from '@/types'

const ts = (h: number, m = 0) => {
  const d = new Date()
  d.setHours(d.getHours() - h, d.getMinutes() - m)
  return d.toISOString()
}

export const stats: DashboardStats = {
  confirmedOrders: 687,
  totalConversations: 1247,
  activeOrders: 12,
  totalRevenue: 18420,
  conversionRate: 55.1,
}

export const conversations: Conversation[] = [
  { id: 'c1', psid: '700001', pageId: null, customerName: 'Youssef Ben Ali',  pageName: 'Mobile City Tunis',  status: 'open',      lastMessage: 'slm nheb airpods',                       lastActive: ts(0, 5),  tags: ['order_inquiry'] },
  { id: 'c2', psid: '700002', pageId: null, customerName: 'Sarra Mansouri',   pageName: 'Mobile City Tunis',  status: 'open',      lastMessage: 'chniya 3andkom?',                        lastActive: ts(0, 15), tags: [] },
  { id: 'c3', psid: '700003', pageId: null, customerName: 'Mohamed Trabelsi', pageName: 'Mobile City Sousse', status: 'escalated', lastMessage: 'commande mte3i ma wasletch',             lastActive: ts(1),     tags: ['complaint'] },
  { id: 'c4', psid: '700004', pageId: null, customerName: 'Rim Khelifi',      pageName: 'Mobile City Sousse', status: 'completed', lastMessage: 'merci, bien recu',                        lastActive: ts(2, 30), tags: ['order_completed'] },
  { id: 'c5', psid: '700005', pageId: null, customerName: 'Ahmed Bouazizi',   pageName: 'Mobile City Sfax',   status: 'open',      lastMessage: 'b9adeh smartwatch m3a livraison?',       lastActive: ts(0, 30), tags: ['price_inquiry'] },
  { id: 'c6', psid: '700006', pageId: null, customerName: null,                pageName: 'Mobile City Tunis',  status: 'open',      lastMessage: 'slm',                                     lastActive: ts(0, 2),  tags: [] },
]

const baseOrder = {
  psid: null,
  customerFirstName: null,
  customerLastName: null,
  customerEmail: null,
  address: null,
  city: null,
  quantity: 1,
  notes: null,
  updatedAt: null,
}

export const orders: Order[] = [
  { ...baseOrder, id: 'ORD-2841', customerName: 'Youssef Ben Ali',  customerPhone: '95160817', product: 'Airpods Pro 2 ANC',     price: 25,    subtotal: 25,    deliveryFee: 7, totalAmount: 32,    status: 'pending',    pageId: null, pageName: 'Mobile City Tunis',  governorate: 'Nabeul',   createdAt: ts(0, 30) },
  { ...baseOrder, id: 'ORD-2840', customerName: 'Rim Khelifi',      customerPhone: '27870711', product: 'Smartwatch Y68',         price: 17.9,  subtotal: 17.9,  deliveryFee: 7, totalAmount: 24.9,  status: 'delivered',  pageId: null, pageName: 'Mobile City Sousse', governorate: 'Sousse',   createdAt: ts(2)    },
  { ...baseOrder, id: 'ORD-2839', customerName: 'Ines Belhaj',      customerPhone: '55443322', product: 'Cable 4en1 GA-03',       price: 15,    subtotal: 15,    deliveryFee: 7, totalAmount: 22,    status: 'shipped',    pageId: null, pageName: 'Mobile City Sfax',   governorate: 'Sfax',     createdAt: ts(5)    },
  { ...baseOrder, id: 'ORD-2838', customerName: 'Mariem Dridi',     customerPhone: '22334455', product: 'Airpods 4',              price: 29,    subtotal: 29,    deliveryFee: 7, totalAmount: 36,    status: 'confirmed',  pageId: null, pageName: 'Mobile City Tunis',  governorate: 'Ariana',   createdAt: ts(8)    },
  { ...baseOrder, id: 'ORD-2837', customerName: 'Walid Saidi',      customerPhone: '99887766', product: 'Console Game Stick 4K',  price: 79,    subtotal: 79,    deliveryFee: 7, totalAmount: 86,    status: 'processing', pageId: null, pageName: 'Mobile City Sousse', governorate: 'Monastir', createdAt: ts(6)    },
  { ...baseOrder, id: 'ORD-2836', customerName: 'Nour Hamdi',       customerPhone: '55667788', product: 'Camera 360 1080P',       price: 45,    subtotal: 45,    deliveryFee: 7, totalAmount: 52,    status: 'delivered',  pageId: null, pageName: 'Mobile City Sfax',   governorate: 'Gabes',    createdAt: ts(72)   },
]

export const messages: Record<string, Message[]> = {
  c1: [
    { id: 'm1',  conversationId: 'c1', from: 'customer', text: 'slm',                                              at: ts(0, 12) },
    { id: 'm2',  conversationId: 'c1', from: 'bot',      text: 'Bonjour 👋 bienvenue chez Mobile City. Comment puis-je vous aider ?', at: ts(0, 11) },
    { id: 'm3',  conversationId: 'c1', from: 'customer', text: 'nheb airpods',                                     at: ts(0, 10) },
    { id: 'm4',  conversationId: 'c1', from: 'bot',      text: 'Nous avons : Airpods 3 (29 DT), Airpods 4 (29 DT), Airpods Pro 2 ANC (25 DT). Lequel vous intéresse ?', at: ts(0, 9) },
    { id: 'm5',  conversationId: 'c1', from: 'customer', text: 'pro 2 chneya el prix m3a livraison?',              at: ts(0, 7) },
    { id: 'm6',  conversationId: 'c1', from: 'bot',      text: 'Airpods Pro 2 ANC : 25 DT + 7 DT livraison = 32 DT. Vous voulez confirmer la commande ?', at: ts(0, 6) },
    { id: 'm7',  conversationId: 'c1', from: 'customer', text: 'oui',                                              at: ts(0, 5) },
  ],
  c2: [
    { id: 'm10', conversationId: 'c2', from: 'customer', text: 'chniya 3andkom?',                                  at: ts(0, 16) },
    { id: 'm11', conversationId: 'c2', from: 'bot',      text: 'Catalogue complet : écouteurs, montres, gaming, smart home. Quelle catégorie vous intéresse ?', at: ts(0, 15) },
  ],
  c3: [
    { id: 'm20', conversationId: 'c3', from: 'customer', text: 'commande mte3i ma wasletch',                       at: ts(1, 5) },
    { id: 'm21', conversationId: 'c3', from: 'bot',      text: 'Désolé pour ce désagrément. Je transfère votre demande à un agent.', at: ts(1, 4) },
    { id: 'm22', conversationId: 'c3', from: 'human',    text: 'Bonjour, je suis Sami du support. Pouvez-vous partager votre numéro de commande ?', at: ts(1) },
  ],
  c4: [
    { id: 'm30', conversationId: 'c4', from: 'customer', text: 'merci, bien recu',                                 at: ts(2, 30) },
  ],
  c5: [
    { id: 'm40', conversationId: 'c5', from: 'customer', text: 'b9adeh smartwatch m3a livraison?',                 at: ts(0, 31) },
    { id: 'm41', conversationId: 'c5', from: 'bot',      text: 'Smartwatch Y68 : 17.9 DT + 7 DT = 24.9 DT.',       at: ts(0, 30) },
  ],
  c6: [
    { id: 'm50', conversationId: 'c6', from: 'customer', text: 'slm',                                              at: ts(0, 2) },
  ],
}

export const products: Product[] = [
  { id: '1',  pageId: null, sku: 'AP3',    name: 'Airpods 3',                    category: 'Earphones',    price: 29,    originalPrice: 49,    inStock: true,  image: null },
  { id: '2',  pageId: null, sku: 'AP4',    name: 'Airpods 4',                    category: 'Earphones',    price: 29,    originalPrice: 49,    inStock: true,  image: null },
  { id: '3',  pageId: null, sku: 'APRO2',  name: 'Airpods Pro 2 ANC',            category: 'Earphones',    price: 25,    originalPrice: 39,    inStock: true,  image: null },
  { id: '4',  pageId: null, sku: 'SWY68',  name: 'Smartwatch Y68',               category: 'Smartwatches', price: 17.9,  originalPrice: 49,    inStock: true,  image: null },
  { id: '5',  pageId: null, sku: 'GSL4K',  name: 'Console Game Stick Lite 4K',   category: 'Gaming',       price: 79,    originalPrice: 129,   inStock: true,  image: null },
  { id: '6',  pageId: null, sku: 'CAM360', name: 'Ampoule Camera 360 1080P',     category: 'Smart Home',   price: 45,    originalPrice: 49,    inStock: true,  image: null },
]

// Top products by sales (for dashboard chart)
export const topProducts = [
  { name: 'Airpods Pro 2',     sales: 142 },
  { name: 'Smartwatch Y68',    sales: 98 },
  { name: 'Console Game Stick',sales: 76 },
  { name: 'Camera 360',        sales: 54 },
  { name: 'Cable GA-03',       sales: 41 },
  { name: 'Pack W26 Pro',      sales: 28 },
]

// Weekly trend
export const weeklyTrend = [
  { day: 'Lun', conversations: 142, orders: 38 },
  { day: 'Mar', conversations: 156, orders: 42 },
  { day: 'Mer', conversations: 138, orders: 35 },
  { day: 'Jeu', conversations: 178, orders: 51 },
  { day: 'Ven', conversations: 195, orders: 58 },
  { day: 'Sam', conversations: 234, orders: 72 },
  { day: 'Dim', conversations: 204, orders: 64 },
]
