// Vario CRM Achats — purchase orders: stock ordered from suppliers but not yet
// received. Receiving updates products.stock_qty and writes the stock ledger
// (stock_movements), closing the loop between purchasing and inventory.
import { useEffect, useMemo, useState } from 'react'
import { PackagePlus, Plus, Loader2, Trash2, PackageCheck, Wallet, Boxes, X } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { supabase, hasSupabase } from '@/lib/supabase'

type PoStatus = 'draft' | 'ordered' | 'partially_received' | 'received' | 'cancelled'

const PO_STATUS: Record<PoStatus, { label: string; tone: 'neutral' | 'blue' | 'amber' | 'emerald' | 'rose' }> = {
  draft: { label: 'Brouillon', tone: 'neutral' },
  ordered: { label: 'Commandé', tone: 'blue' },
  partially_received: { label: 'Partiel', tone: 'amber' },
  received: { label: 'Reçu', tone: 'emerald' },
  cancelled: { label: 'Annulé', tone: 'rose' },
}

interface Po {
  id: number
  supplier_id: number | null
  status: PoStatus
  total_amount: number
  notes: string | null
  created_at: string
}
interface PoItem {
  id: number
  po_id: number
  product_id: number | null
  qty_ordered: number
  qty_received: number
  unit_cost: number
}
interface SupplierLite { id: number; name: string }
interface Movement { id: number; product_id: number | null; delta: number; reason: string; created_at: string }

interface DraftLine { productId: string; qty: string; cost: string }

export default function PurchasesPage() {
  const { products } = useData()
  const [pos, setPos] = useState<Po[]>([])
  const [items, setItems] = useState<PoItem[]>([])
  const [suppliers, setSuppliers] = useState<SupplierLite[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([{ productId: '', qty: '', cost: '' }])
  const [receiveInputs, setReceiveInputs] = useState<Record<number, string>>({})

  const productById = useMemo(() => {
    const m = new Map<string, { name: string; stockQty: number | null }>()
    for (const p of products) m.set(p.id, { name: p.name, stockQty: p.stockQty ?? null })
    return m
  }, [products])

  async function load() {
    if (!hasSupabase) { setLoading(false); return }
    setLoading(true)
    const [p, i, s, m] = await Promise.all([
      supabase!.from('purchase_orders').select('*').order('id', { ascending: false }),
      supabase!.from('purchase_order_items').select('*'),
      supabase!.from('suppliers').select('id,name').eq('is_active', true).order('name'),
      supabase!.from('stock_movements').select('*').order('id', { ascending: false }).limit(20),
    ])
    setPos((p.data ?? []).map((r: any) => ({ ...r, total_amount: parseFloat(r.total_amount) || 0 })))
    setItems((i.data ?? []).map((r: any) => ({ ...r, unit_cost: parseFloat(r.unit_cost) || 0 })))
    setSuppliers(s.data ?? [])
    setMovements(m.data ?? [])
    if (p.error) setError(p.error.message)
    setLoading(false)
  }
  useEffect(() => { void load() }, [])

  const supplierName = (id: number | null) => suppliers.find((s) => s.id === id)?.name ?? (id ? `Fournisseur #${id}` : '—')

  const openPos = pos.filter((p) => ['draft', 'ordered', 'partially_received'].includes(p.status))
  const owedOnOpen = openPos.reduce((s, p) => s + p.total_amount, 0)
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0)
  const receivedThisMonth = movements
    .filter((m) => m.reason.startsWith('po') && new Date(m.created_at) >= monthStart && m.delta > 0)
    .reduce((s, m) => s + m.delta, 0)

  function updLine(idx: number, k: keyof DraftLine, v: string) {
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, [k]: v } : l)))
  }
  const draftTotal = lines.reduce((s, l) => s + (parseFloat(l.cost) || 0) * (parseInt(l.qty, 10) || 0), 0)

  async function createPo(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase) return
    const valid = lines.filter((l) => l.productId && (parseInt(l.qty, 10) || 0) > 0)
    if (!valid.length) { setError('Ajoutez au moins une ligne produit avec quantité.'); return }
    setBusy(true)
    setError(null)
    try {
      const { data: po, error: e1 } = await supabase!
        .from('purchase_orders')
        .insert({ supplier_id: supplierId ? Number(supplierId) : null, status: 'ordered', total_amount: draftTotal })
        .select('id')
        .single()
      if (e1) throw e1
      const { error: e2 } = await supabase!.from('purchase_order_items').insert(
        valid.map((l) => ({
          po_id: po!.id,
          product_id: Number(l.productId),
          qty_ordered: parseInt(l.qty, 10) || 0,
          unit_cost: parseFloat(l.cost) || 0,
        })),
      )
      if (e2) throw e2
      if (supplierId) {
        const { data: sup } = await supabase!.from('suppliers').select('balance_owed').eq('id', Number(supplierId)).single()
        const cur = parseFloat((sup as any)?.balance_owed) || 0
        await supabase!.from('suppliers').update({ balance_owed: cur + draftTotal }).eq('id', Number(supplierId))
      }
      setCreating(false)
      setSupplierId('')
      setLines([{ productId: '', qty: '', cost: '' }])
      await load()
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy(false)
    }
  }

  // Receive quantities typed into the inputs for this PO's lines: bump stock,
  // write the ledger, update item counters, then derive the PO status.
  async function receive(po: Po) {
    if (!hasSupabase) return
    const poItems = items.filter((i) => i.po_id === po.id)
    const toApply = poItems
      .map((i) => ({ item: i, qty: Math.min(parseInt(receiveInputs[i.id] ?? '', 10) || 0, i.qty_ordered - i.qty_received) }))
      .filter((x) => x.qty > 0)
    if (!toApply.length) { setError('Saisissez une quantité à recevoir.'); return }
    setBusy(true)
    setError(null)
    try {
      for (const { item, qty } of toApply) {
        const { error: e1 } = await supabase!.from('purchase_order_items')
          .update({ qty_received: item.qty_received + qty }).eq('id', item.id)
        if (e1) throw e1
        if (item.product_id != null) {
          const info = productById.get(String(item.product_id))
          const newQty = (info?.stockQty ?? 0) + qty
          const { error: e2 } = await supabase!.from('products').update({ stock_qty: newQty, in_stock: true }).eq('id', item.product_id)
          if (e2) throw e2
          await supabase!.from('stock_movements').insert({
            product_id: item.product_id, delta: qty, reason: `po#${po.id}`, note: 'Réception achat',
          })
        }
      }
      const after = items.map((i) => {
        const applied = toApply.find((x) => x.item.id === i.id)
        return applied ? { ...i, qty_received: i.qty_received + applied.qty } : i
      }).filter((i) => i.po_id === po.id)
      const allDone = after.every((i) => i.qty_received >= i.qty_ordered)
      await supabase!.from('purchase_orders').update({ status: allDone ? 'received' : 'partially_received' }).eq('id', po.id)
      setReceiveInputs({})
      await load()
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy(false)
    }
  }

  async function cancelPo(po: Po) {
    if (!hasSupabase) return
    if (!confirm(`Annuler l'achat #${po.id} ?`)) return
    await supabase!.from('purchase_orders').update({ status: 'cancelled' }).eq('id', po.id)
    await load()
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Achats</h1>
          <p className="text-sm text-muted-foreground mt-1">Commandes fournisseurs et réception de stock.</p>
        </div>
        <Button size="sm" onClick={() => setCreating((c) => !c)}>
          {creating ? <X size={14} strokeWidth={1.75} /> : <Plus size={14} strokeWidth={1.75} />}
          {creating ? 'Fermer' : 'Nouvel achat'}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={PackagePlus}  label="Achats"            value={pos.length} />
        <KpiCard tone="amber"   icon={Boxes}        label="En cours"          value={openPos.length} />
        <KpiCard tone="rose"    icon={Wallet}       label="Montant en cours"  value={formatDT(owedOnOpen)} />
        <KpiCard tone="emerald" icon={PackageCheck} label="Unités reçues (mois)" value={receivedThisMonth} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>{error}</div>
      )}

      {creating && (
        <Card>
          <CardContent className="p-4">
            <form onSubmit={createPo} className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand min-w-[220px]"
                >
                  <option value="">— Fournisseur (optionnel) —</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <span className="text-sm font-semibold tabular text-foreground ml-auto">Total : {formatDT(draftTotal)}</span>
              </div>
              {lines.map((l, idx) => (
                <div key={idx} className="flex items-center gap-2 flex-wrap">
                  <select
                    value={l.productId}
                    onChange={(e) => updLine(idx, 'productId', e.target.value)}
                    className="flex-1 min-w-[220px] h-9 rounded-lg border border-[var(--border)] bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option value="">— Produit —</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <Input type="number" min="1" step="1" value={l.qty} onChange={(e) => updLine(idx, 'qty', e.target.value)} placeholder="Qté" className="w-[90px]" />
                  <Input type="number" min="0" step="0.01" value={l.cost} onChange={(e) => updLine(idx, 'cost', e.target.value)} placeholder="Coût/u (DT)" className="w-[120px]" />
                  <Button type="button" variant="ghost" size="sm" disabled={lines.length === 1}
                    onClick={() => setLines((ls) => ls.filter((_, i) => i !== idx))}>
                    <Trash2 size={13} strokeWidth={1.75} />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setLines((ls) => [...ls, { productId: '', qty: '', cost: '' }])}>
                  <Plus size={13} strokeWidth={1.75} /> Ligne
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <PackagePlus size={14} strokeWidth={1.75} />}
                  Créer l'achat
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Chargement…</CardContent></Card>
      ) : pos.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <PackagePlus size={28} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">Aucun achat</div>
            <div className="text-xs text-muted-foreground mt-1">Créez un achat fournisseur ; sa réception alimentera le stock.</div>
          </CardContent>
        </Card>
      ) : (
        pos.map((po) => {
          const poItems = items.filter((i) => i.po_id === po.id)
          const cfg = PO_STATUS[po.status] ?? PO_STATUS.draft
          const receivable = ['ordered', 'partially_received', 'draft'].includes(po.status)
          return (
            <Card key={po.id}>
              <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 flex-wrap border-b border-[var(--border)]">
                <span className="text-sm font-semibold text-foreground tabular">Achat #{po.id}</span>
                <Badge tone={cfg.tone} dot>{cfg.label}</Badge>
                <span className="text-xs text-muted-foreground">{supplierName(po.supplier_id)}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(po.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
                <span className="text-sm font-semibold tabular text-foreground ml-auto">{formatDT(po.total_amount)}</span>
                {receivable && (
                  <>
                    <Button size="sm" onClick={() => void receive(po)} disabled={busy}>
                      <PackageCheck size={13} strokeWidth={1.75} /> Recevoir
                    </Button>
                    <Button variant="ghost" size="sm" className="text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void cancelPo(po)}>
                      <X size={13} strokeWidth={1.75} />
                    </Button>
                  </>
                )}
              </div>
              <div className="divide-y divide-[var(--border)]">
                {poItems.map((i) => {
                  const remaining = i.qty_ordered - i.qty_received
                  return (
                    <div key={i.id} className="px-4 sm:px-5 py-2.5 flex items-center gap-3 flex-wrap">
                      <span className="text-sm text-foreground flex-1 min-w-[160px] truncate">
                        {i.product_id != null ? (productById.get(String(i.product_id))?.name ?? `Produit #${i.product_id}`) : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground tabular">
                        {i.qty_received}/{i.qty_ordered} reçu · {formatDT(i.unit_cost)}/u
                      </span>
                      {receivable && remaining > 0 && (
                        <input
                          type="number" min="0" max={remaining} step="1"
                          value={receiveInputs[i.id] ?? ''}
                          onChange={(e) => setReceiveInputs((r) => ({ ...r, [i.id]: e.target.value }))}
                          placeholder={`+${remaining}`}
                          className="w-[76px] h-7 rounded-md border border-[var(--border)] bg-surface px-2 text-xs text-right tabular focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </Card>
          )
        })
      )}

      {movements.length > 0 && (
        <Card>
          <div className="px-5 py-3 border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Mouvements de stock récents
          </div>
          <div className="divide-y divide-[var(--border)]">
            {movements.map((m) => (
              <div key={m.id} className="px-5 py-2.5 flex items-center gap-3 text-sm">
                <Badge tone={m.delta >= 0 ? 'emerald' : 'rose'}>{m.delta >= 0 ? `+${m.delta}` : m.delta}</Badge>
                <span className="text-foreground flex-1 truncate">
                  {m.product_id != null ? (productById.get(String(m.product_id))?.name ?? `Produit #${m.product_id}`) : '—'}
                </span>
                <span className="text-xs text-muted-foreground">{m.reason}</span>
                <span className="text-xs text-muted-foreground tabular">
                  {new Date(m.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
