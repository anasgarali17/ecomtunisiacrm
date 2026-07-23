import { ArrowUpRight, MoreHorizontal } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useData } from '@/context/data-context'
import type { OrderStatus } from '@/types'
import { formatDT, initials, safeName } from '@/lib/utils'

const STATUS: Record<OrderStatus, { label: string; tone: 'emerald' | 'blue' | 'amber' | 'purple' | 'rose' }> = {
  pending:          { label: 'Nouvelle',     tone: 'amber'   },
  confirmed:        { label: 'Confirmée',    tone: 'blue'    },
  processing:       { label: 'Traitement',   tone: 'purple'  },
  shipped:          { label: 'Expédiée',     tone: 'blue'    },
  out_for_delivery: { label: 'En livraison', tone: 'purple'  },
  delivered:        { label: 'Livrée',       tone: 'emerald' },
  paid:             { label: 'Payée',        tone: 'emerald' },
  returned:         { label: 'Retournée',    tone: 'rose'    },
  cancelled:        { label: 'Annulée',      tone: 'rose'    },
}

export function OrdersTable() {
  const { orders: allOrders } = useData()
  const orders = allOrders.slice(0, 8)
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Commandes récentes</CardTitle>
          <button
            className="inline-flex items-center gap-1 text-sm font-medium transition-colors"
            style={{ color: 'var(--brand)' }}
          >
            Voir tout
            <ArrowUpRight size={13} strokeWidth={2} />
          </button>
        </div>
      </CardHeader>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-y border-border">
              {['Client', 'Produit', 'Total', 'Page', 'Statut', 'Date', ''].map((h) => (
                <th
                  key={h}
                  className="px-6 py-3 text-left text-[11px] font-medium uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)', letterSpacing: '0.06em' }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o, i) => {
              const name = safeName(o.customerName)
              const cfg = STATUS[o.status]
              return (
                <tr
                  key={o.id}
                  className="transition-colors hover:bg-surface-2"
                  style={{ borderBottom: i === orders.length - 1 ? 'none' : '1px solid var(--border)' }}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center justify-center flex-shrink-0"
                        style={{
                          width: 32, height: 32, borderRadius: 999,
                          background: 'var(--blue-bg)', color: 'var(--blue-fg)',
                          fontSize: 12, fontWeight: 600,
                        }}
                      >
                        {initials(o.customerName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">{name}</div>
                        <div className="text-xs text-muted-foreground truncate font-mono">{o.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-muted-foreground">{o.product || '—'}</td>
                  <td className="px-6 py-4 text-sm font-semibold tabular text-foreground">{formatDT(o.totalAmount)}</td>
                  <td className="px-6 py-4">
                    <Badge tone="neutral">{o.pageName?.split(' ').pop() || '—'}</Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Badge tone={cfg.tone} dot>
                      {cfg.label}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-xs text-muted-foreground tabular">
                    {new Date(o.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                  </td>
                  <td className="px-6 py-4">
                    <Button variant="ghost" size="icon" aria-label="Plus d'actions">
                      <MoreHorizontal size={16} strokeWidth={1.75} />
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
