// Vario CRM — rule-based COD risk scoring. Deterministic, computed from the
// merchant's own history. No external AI calls. Score 0-100, higher = riskier.
import type { Order } from '@/types'

export type RiskLevel = 'low' | 'medium' | 'high' | 'very_high'

export interface RiskResult {
  score: number
  level: RiskLevel
  reasons: string[]
}

const BAD = new Set(['returned', 'cancelled'])
const GOOD = new Set(['delivered', 'paid'])

export function riskLevel(score: number): RiskLevel {
  if (score >= 75) return 'very_high'
  if (score >= 50) return 'high'
  if (score >= 25) return 'medium'
  return 'low'
}

export const RISK_META: Record<RiskLevel, { label: string; tone: 'emerald' | 'amber' | 'rose' | 'purple' }> = {
  low: { label: 'Risque faible', tone: 'emerald' },
  medium: { label: 'Risque moyen', tone: 'amber' },
  high: { label: 'Risque élevé', tone: 'rose' },
  very_high: { label: 'Très risqué', tone: 'purple' },
}

/** Failure rate helper over a slice of history: returned+cancelled / decided. */
function failRate(orders: Order[]): { rate: number; n: number } {
  const decided = orders.filter((o) => BAD.has(o.status) || GOOD.has(o.status))
  if (!decided.length) return { rate: 0, n: 0 }
  return { rate: decided.filter((o) => BAD.has(o.status)).length / decided.length, n: decided.length }
}

export function scoreOrder(
  order: Order,
  history: Order[],
  blacklistPhones: Set<string>,
  blacklistPsids: Set<string>,
): RiskResult {
  let score = 0
  const reasons: string[] = []

  // 1) Blacklist — dominant signal.
  if ((order.customerPhone && blacklistPhones.has(order.customerPhone)) ||
      (order.psid && blacklistPsids.has(order.psid))) {
    score += 60
    reasons.push('Client sur liste noire')
  }

  // 2) Customer history by phone/psid.
  const mine = history.filter((o) =>
    o.id !== order.id &&
    ((order.customerPhone && o.customerPhone === order.customerPhone) ||
     (order.psid && o.psid === order.psid)),
  )
  const mineRate = failRate(mine)
  if (mineRate.n >= 1 && mineRate.rate >= 0.5) {
    score += 30
    reasons.push(`Historique client: ${Math.round(mineRate.rate * 100)}% échecs (${mineRate.n})`)
  } else if (mine.some((o) => GOOD.has(o.status))) {
    score -= 15
    reasons.push('Client déjà livré avec succès')
  }

  // 3) Destination zone failure rate (needs enough volume to mean anything).
  if (order.governorate) {
    const zone = failRate(history.filter((o) => o.id !== order.id && o.governorate === order.governorate))
    if (zone.n >= 5 && zone.rate >= 0.4) {
      score += 15
      reasons.push(`Zone ${order.governorate}: ${Math.round(zone.rate * 100)}% échecs`)
    }
  }

  // 4) Product failure rate.
  if (order.product) {
    const prod = failRate(history.filter((o) => o.id !== order.id && o.product === order.product))
    if (prod.n >= 5 && prod.rate >= 0.4) {
      score += 10
      reasons.push('Produit souvent retourné')
    }
  }

  // 5) Late-night order (00h-06h local).
  const h = new Date(order.createdAt).getHours()
  if (h >= 0 && h < 6) {
    score += 10
    reasons.push('Commande tard la nuit')
  }

  // 6) Missing/vague contact & address data.
  if (!order.customerPhone) {
    score += 20
    reasons.push('Pas de téléphone')
  }
  if (!order.address && !order.governorate) {
    score += 15
    reasons.push('Adresse absente')
  } else if (order.address && order.address.trim().length < 4) {
    score += 10
    reasons.push('Adresse vague')
  }

  // 7) Unusually high value vs zone average (2x+).
  if (order.governorate && order.totalAmount > 0) {
    const zoneOrders = history.filter((o) => o.id !== order.id && o.governorate === order.governorate && o.totalAmount > 0)
    if (zoneOrders.length >= 5) {
      const avg = zoneOrders.reduce((s, o) => s + o.totalAmount, 0) / zoneOrders.length
      if (order.totalAmount > avg * 2) {
        score += 10
        reasons.push('Montant inhabituellement élevé')
      }
    }
  }

  score = Math.max(0, Math.min(100, score))
  return { score, level: riskLevel(score), reasons }
}
