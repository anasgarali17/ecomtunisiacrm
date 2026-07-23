// Vario CRM Finance — revenue from the order lifecycle vs categorized expenses.
// Revenue counts delivered + paid orders (COD cash actually collectible);
// "en attente courier" = delivered but not yet remitted (status delivered, not paid).
import { useEffect, useMemo, useState } from 'react'
import { DollarSign, TrendingUp, TrendingDown, Truck, Plus, Trash2, Loader2, Calendar } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { supabase, hasSupabase } from '@/lib/supabase'

const EXPENSE_CATEGORIES = ['Publicité', 'Livraison', 'Salaires', 'Achat produits', 'Retours', 'Autre'] as const

interface Expense {
  id: number
  category: string
  label: string
  amount: number
  spent_at: string
}

const RANGES: Record<string, number | null> = { '7d': 7, '30d': 30, '90d': 90, all: null }
const RANGE_LABELS: Record<string, string> = { '7d': '7 jours', '30d': '30 jours', '90d': '90 jours', all: 'Tout' }

export default function FinancePage() {
  const { orders } = useData()
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [range, setRange] = useState<string>('30d')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0])

  async function load() {
    if (!hasSupabase) return
    const { data, error: err } = await supabase!.from('expenses').select('*').order('spent_at', { ascending: false })
    if (err) { setError(err.message); return }
    setExpenses((data ?? []).map((r: any) => ({ ...r, amount: parseFloat(r.amount) || 0 })))
  }
  useEffect(() => { void load() }, [])

  const cutoff = useMemo(() => {
    const days = RANGES[range]
    return days === null ? null : Date.now() - days * 864e5
  }, [range])

  const scopedOrders = useMemo(
    () => orders.filter((o) => cutoff === null || new Date(o.createdAt).getTime() >= cutoff),
    [orders, cutoff],
  )
  const scopedExpenses = useMemo(
    () => expenses.filter((e) => cutoff === null || new Date(e.spent_at).getTime() >= cutoff),
    [expenses, cutoff],
  )

  const collected = scopedOrders.filter((o) => o.status === 'paid').reduce((s, o) => s + o.totalAmount, 0)
  const deliveredNotPaid = scopedOrders.filter((o) => o.status === 'delivered').reduce((s, o) => s + o.totalAmount, 0)
  const confirmedPipeline = scopedOrders
    .filter((o) => ['confirmed', 'processing', 'shipped', 'out_for_delivery'].includes(o.status))
    .reduce((s, o) => s + o.totalAmount, 0)
  const grossRevenue = collected + deliveredNotPaid
  const totalExpenses = scopedExpenses.reduce((s, e) => s + e.amount, 0)
  const net = grossRevenue - totalExpenses

  const byCategory = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of scopedExpenses) m.set(e.category, (m.get(e.category) ?? 0) + e.amount)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [scopedExpenses])

  async function addExpense(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase || !label.trim() || !amount.trim()) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase!.from('expenses').insert({
      category, label: label.trim(), amount: parseFloat(amount) || 0,
    })
    setBusy(false)
    if (err) { setError(err.message); return }
    setLabel(''); setAmount('')
    await load()
  }

  async function removeExpense(id: number) {
    if (!hasSupabase) return
    await supabase!.from('expenses').delete().eq('id', id)
    await load()
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Finance</h1>
          <p className="text-sm text-muted-foreground mt-1">Revenus COD, dépenses et marge nette.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Calendar size={14} className="text-muted-foreground" />
          {Object.keys(RANGES).map((k) => (
            <button
              key={k}
              onClick={() => setRange(k)}
              className={
                range === k
                  ? 'h-7 px-3 rounded-md text-xs font-medium bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'h-7 px-3 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]'
              }
            >
              {RANGE_LABELS[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="emerald" icon={DollarSign}   label="Revenu brut (livré + payé)" value={formatDT(grossRevenue)} />
        <KpiCard tone="amber"   icon={Truck}        label="Chez le livreur (non remis)" value={formatDT(deliveredNotPaid)} />
        <KpiCard tone="rose"    icon={TrendingDown} label="Dépenses"                   value={formatDT(totalExpenses)} />
        <KpiCard tone={net >= 0 ? 'blue' : 'rose'} icon={TrendingUp} label="Net" value={formatDT(net)} hint={`Pipeline confirmé : ${formatDT(confirmedPipeline)}`} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle dépense</CardTitle>
            <CardDescription>Publicité, livraison, salaires… tout ce qui sort.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={addExpense} className="space-y-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={
                      category === c
                        ? 'h-7 px-3 rounded-md text-xs font-medium bg-[var(--brand-soft)] text-[var(--brand)]'
                        : 'h-7 px-3 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]'
                    }
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : Campagne Meta caméra" className="flex-1" />
                <Input type="number" step="0.1" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="DT" className="w-[110px]" />
                <Button type="submit" size="sm" disabled={busy || !label.trim() || !amount.trim()}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={1.75} />}
                </Button>
              </div>
            </form>

            <div className="mt-5 space-y-2">
              {byCategory.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4">Aucune dépense sur la période.</div>
              ) : byCategory.map(([cat, sum]) => (
                <div key={cat} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-[110px] shrink-0 truncate">{cat}</span>
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${totalExpenses > 0 ? Math.max(4, (sum / totalExpenses) * 100) : 0}%`, background: 'var(--brand)' }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular text-foreground w-[80px] text-right">{formatDT(sum)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dépenses récentes</CardTitle>
            <CardDescription>{scopedExpenses.length} ligne{scopedExpenses.length > 1 ? 's' : ''} sur la période</CardDescription>
          </CardHeader>
          <div className="divide-y divide-[var(--border)] max-h-[420px] overflow-y-auto">
            {scopedExpenses.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">Rien à afficher.</div>
            ) : scopedExpenses.map((e) => (
              <div key={e.id} className="px-5 py-3 flex items-center gap-3">
                <Badge tone="neutral">{e.category}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-foreground truncate">{e.label}</div>
                  <div className="text-[11px] text-muted-foreground">{new Date(e.spent_at).toLocaleDateString('fr-FR')}</div>
                </div>
                <span className="text-sm font-semibold tabular text-foreground">{formatDT(e.amount)}</span>
                <Button variant="ghost" size="sm" className="text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void removeExpense(e.id)}>
                  <Trash2 size={13} strokeWidth={1.75} />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
