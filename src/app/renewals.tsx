// Vario CRM Relances — customers statistically due to reorder. Cadence comes
// from the customer's own order gaps when they have 2+ orders, otherwise a
// default cycle. Follow-up happens by phone / WhatsApp / Messenger.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCcw, Phone, MessageSquare, Clock, AlertTriangle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { KpiCard } from '@/components/ui/kpi-card'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import { useData } from '@/context/data-context'

const DEFAULT_CYCLE_DAYS = 45 // no personal cadence yet → assume a reorder cycle
const WINDOWS = [3, 7, 14, 30] as const

interface RenewalRow {
  psid: string | null
  phone: string | null
  name: string | null
  lastProduct: string | null
  lastOrderAt: string
  dueAt: number
  overdueDays: number
}

export default function RenewalsPage() {
  const { orders } = useData()
  const navigate = useNavigate()
  const [windowDays, setWindowDays] = useState<number>(14)

  const rows = useMemo<RenewalRow[]>(() => {
    const byCustomer = new Map<string, typeof orders>()
    for (const o of orders) {
      if (['cancelled', 'returned'].includes(o.status)) continue
      const key = o.psid ?? o.customerPhone ?? o.id
      const arr = byCustomer.get(key) ?? []
      arr.push(o)
      byCustomer.set(key, arr)
    }
    const now = Date.now()
    const out: RenewalRow[] = []
    for (const list of byCustomer.values()) {
      const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      const last = sorted[sorted.length - 1]
      // Personal cadence = average gap between this customer's orders.
      let cycle = DEFAULT_CYCLE_DAYS
      if (sorted.length >= 2) {
        const gaps: number[] = []
        for (let i = 1; i < sorted.length; i++) {
          gaps.push(new Date(sorted[i].createdAt).getTime() - new Date(sorted[i - 1].createdAt).getTime())
        }
        cycle = Math.max(7, Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length / 864e5))
      }
      const dueAt = new Date(last.createdAt).getTime() + cycle * 864e5
      out.push({
        psid: last.psid,
        phone: last.customerPhone,
        name: last.customerName,
        lastProduct: last.product,
        lastOrderAt: last.createdAt,
        dueAt,
        overdueDays: Math.floor((now - dueAt) / 864e5),
      })
    }
    return out.sort((a, b) => b.overdueDays - a.overdueDays)
  }, [orders])

  const now = Date.now()
  const inWindow = rows.filter((r) => r.dueAt <= now + windowDays * 864e5)
  const overdue = rows.filter((r) => r.overdueDays > 0)
  const dueSoon = rows.filter((r) => r.overdueDays <= 0 && r.dueAt <= now + windowDays * 864e5)

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Relances</h1>
          <p className="text-sm text-muted-foreground mt-1">Clients dus pour un rachat, d'après leur cadence d'achat.</p>
        </div>
        <div className="flex items-center gap-1.5">
          {WINDOWS.map((w) => (
            <button
              key={w}
              onClick={() => setWindowDays(w)}
              className={cn(
                'h-7 px-3 rounded-md text-xs font-medium transition-colors',
                windowDays === w
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
              )}
            >
              {w} j
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard tone="blue"  icon={RotateCcw}     label={`Dans la fenêtre (${windowDays} j)`} value={inWindow.length} />
        <KpiCard tone="rose"  icon={AlertTriangle} label="En retard"    value={overdue.length} />
        <KpiCard tone="amber" icon={Clock}         label="Bientôt dus"  value={dueSoon.length} />
      </div>

      <Card>
        {inWindow.length === 0 ? (
          <CardContent className="py-16 text-center">
            <RotateCcw size={28} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">Personne à relancer dans cette fenêtre</div>
            <div className="text-xs text-muted-foreground mt-1">Les clients apparaîtront ici quand leur cycle de rachat arrive.</div>
          </CardContent>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {inWindow.map((r, i) => {
              const display = safeName(r.name)
              return (
                <div key={`${r.psid ?? r.phone ?? i}`} className="px-4 sm:px-5 py-3.5 flex items-center gap-4 flex-wrap">
                  <div
                    className="flex items-center justify-center text-[12px] font-semibold shrink-0"
                    style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--purple-bg)', color: 'var(--purple-fg)' }}
                  >
                    {initials(display)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">{display}</span>
                      {r.overdueDays > 0
                        ? <Badge tone="rose" dot>en retard de {r.overdueDays} j</Badge>
                        : <Badge tone="amber" dot>dû dans {Math.max(0, Math.ceil((r.dueAt - now) / 864e5))} j</Badge>}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {r.lastProduct ?? 'produit inconnu'} · dernier achat {timeAgo(r.lastOrderAt)}
                      {r.phone ? ` · ${r.phone}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {r.phone && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => { window.location.href = `tel:${r.phone}` }} title="Appeler">
                          <Phone size={13} strokeWidth={1.75} />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => window.open(`https://wa.me/216${r.phone}`, '_blank', 'noopener')} title="WhatsApp">
                          WA
                        </Button>
                      </>
                    )}
                    {r.psid && (
                      <Button variant="outline" size="sm" onClick={() => navigate(`/messenger?psid=${encodeURIComponent(r.psid!)}`)} title="Messenger">
                        <MessageSquare size={13} strokeWidth={1.75} />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
