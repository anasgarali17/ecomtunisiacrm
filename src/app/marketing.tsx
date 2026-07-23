// Vario CRM Marketing — ad campaigns (manual entry until the ad-platform
// connectors are wired) mapped to products so spend meets real order revenue:
// ROAS, CPA. Also manages upsell offers surfaced in the Confirmation queue.
import { useEffect, useMemo, useState } from 'react'
import { Megaphone, Plus, Trash2, Loader2, TrendingUp, Wallet, ShoppingBag, Sparkles } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { supabase, hasSupabase } from '@/lib/supabase'

const CHANNELS = ['Meta', 'TikTok', 'Google', 'Influenceur', 'Autre'] as const
const WON = new Set(['confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'paid'])

interface Campaign {
  id: number
  name: string
  channel: string
  product_name: string | null
  spend: number
  started_at: string
  ended_at: string | null
}
interface Offer { id: number; product_name: string; addon_name: string; note: string | null }

export default function MarketingPage() {
  const { orders, products } = useData()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cName, setCName] = useState('')
  const [cChannel, setCChannel] = useState<string>('Meta')
  const [cProduct, setCProduct] = useState('')
  const [cSpend, setCSpend] = useState('')
  const [oProduct, setOProduct] = useState('')
  const [oAddon, setOAddon] = useState('')

  const productNames = useMemo(() => [...new Set(products.map((p) => p.name))].sort(), [products])

  async function load() {
    if (!hasSupabase) return
    const [c, o] = await Promise.all([
      supabase!.from('campaigns').select('*').order('id', { ascending: false }),
      supabase!.from('upsell_offers').select('*').order('id'),
    ])
    setCampaigns((c.data ?? []).map((r: any) => ({ ...r, spend: parseFloat(r.spend) || 0 })))
    setOffers(o.data ?? [])
    if (c.error) setError(c.error.message)
  }
  useEffect(() => { void load() }, [])

  // Attribution: revenue of WON orders containing the campaign's product,
  // created between started_at and ended_at (or today).
  function attribution(c: Campaign) {
    if (!c.product_name) return { revenue: 0, count: 0 }
    const start = new Date(c.started_at).getTime()
    const end = c.ended_at ? new Date(c.ended_at).getTime() + 864e5 : Infinity
    let revenue = 0, count = 0
    for (const o of orders) {
      if (!WON.has(o.status)) continue
      const t = new Date(o.createdAt).getTime()
      if (t < start || t > end) continue
      if (!(o.product ?? '').toLowerCase().includes(c.product_name.toLowerCase())) continue
      revenue += o.totalAmount
      count++
    }
    return { revenue, count }
  }

  const totalSpend = campaigns.reduce((s, c) => s + c.spend, 0)
  const totalAttr = campaigns.reduce((s, c) => s + attribution(c).revenue, 0)
  const totalOrders = campaigns.reduce((s, c) => s + attribution(c).count, 0)
  const roas = totalSpend > 0 ? (totalAttr / totalSpend).toFixed(2) : null

  async function addCampaign(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase || !cName.trim()) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase!.from('campaigns').insert({
      name: cName.trim(), channel: cChannel, product_name: cProduct || null, spend: parseFloat(cSpend) || 0,
    })
    setBusy(false)
    if (err) { setError(err.message); return }
    setCName(''); setCSpend('')
    await load()
  }

  async function setSpend(c: Campaign, v: string) {
    if (!hasSupabase) return
    const spend = parseFloat(v)
    if (isNaN(spend) || spend === c.spend) return
    await supabase!.from('campaigns').update({ spend }).eq('id', c.id)
    await load()
  }

  async function removeCampaign(id: number) {
    if (!hasSupabase) return
    await supabase!.from('campaigns').delete().eq('id', id)
    await load()
  }

  async function addOffer(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase || !oProduct || !oAddon) return
    const { error: err } = await supabase!.from('upsell_offers').insert({ product_name: oProduct, addon_name: oAddon })
    if (err) { setError(err.message); return }
    setOAddon('')
    await load()
  }

  async function removeOffer(id: number) {
    if (!hasSupabase) return
    await supabase!.from('upsell_offers').delete().eq('id', id)
    await load()
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Marketing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Dépenses publicitaires par produit, ROAS réel et offres upsell. (Saisie manuelle — connecteurs Meta/TikTok à venir.)
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="rose"    icon={Wallet}      label="Dépense totale"   value={formatDT(totalSpend)} />
        <KpiCard tone="emerald" icon={TrendingUp}  label="Revenu attribué"  value={formatDT(totalAttr)} />
        <KpiCard tone="blue"    icon={Megaphone}   label="ROAS"             value={roas ?? '—'} />
        <KpiCard tone="purple"  icon={ShoppingBag} label="CPA" value={totalOrders > 0 ? formatDT(totalSpend / totalOrders) : '—'} hint={`${totalOrders} commandes attribuées`} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>{error}</div>
      )}

      <Card>
        <CardContent className="p-4">
          <form onSubmit={addCampaign} className="flex items-end gap-3 flex-wrap">
            <div className="flex-1 min-w-[180px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nouvelle campagne</label>
              <Input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Ex : Caméra 360 — juillet" />
            </div>
            <div className="w-[130px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Canal</label>
              <select value={cChannel} onChange={(e) => setCChannel(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border)] bg-surface px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand">
                {CHANNELS.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
              </select>
            </div>
            <div className="w-[210px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Produit lié</label>
              <select value={cProduct} onChange={(e) => setCProduct(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border)] bg-surface px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand">
                <option value="">— Aucun —</option>
                {productNames.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="w-[120px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Dépense (DT)</label>
              <Input type="number" min="0" step="0.1" value={cSpend} onChange={(e) => setCSpend(e.target.value)} placeholder="0" />
            </div>
            <Button type="submit" size="sm" disabled={busy || !cName.trim()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={1.75} />}
              Ajouter
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        {campaigns.length === 0 ? (
          <CardContent className="py-12 text-center">
            <Megaphone size={26} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">Aucune campagne</div>
            <div className="text-xs text-muted-foreground mt-1">Ajoutez vos dépenses pub pour voir le ROAS réel par produit.</div>
          </CardContent>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {campaigns.map((c) => {
              const a = attribution(c)
              const cRoas = c.spend > 0 ? a.revenue / c.spend : null
              return (
                <div key={c.id} className="px-4 sm:px-5 py-3.5 flex items-center gap-3 flex-wrap">
                  <Badge tone="neutral">{c.channel}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-foreground truncate">{c.name}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {c.product_name ?? 'sans produit'} · depuis {new Date(c.started_at).toLocaleDateString('fr-FR')}
                      {` · ${a.count} commande${a.count > 1 ? 's' : ''} · ${formatDT(a.revenue)} attribué`}
                    </div>
                  </div>
                  {cRoas !== null && (
                    <Badge tone={cRoas >= 2 ? 'emerald' : cRoas >= 1 ? 'amber' : 'rose'}>ROAS {cRoas.toFixed(2)}</Badge>
                  )}
                  <div className="flex items-center gap-1.5">
                    <input
                      defaultValue={String(c.spend)}
                      onBlur={(e) => void setSpend(c, e.target.value)}
                      className="w-[84px] h-8 rounded-md border border-[var(--border)] bg-surface px-2 text-sm text-right tabular focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                    <span className="text-[11px] text-muted-foreground">DT</span>
                  </div>
                  <Button variant="ghost" size="sm" className="text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void removeCampaign(c.id)}>
                    <Trash2 size={13} strokeWidth={1.75} />
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles size={15} strokeWidth={1.75} /> Offres upsell</CardTitle>
          <CardDescription>
            Quand un client commande le produit, l'add-on est suggéré dans la file de Confirmation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={addOffer} className="flex items-center gap-2 flex-wrap">
            <select value={oProduct} onChange={(e) => setOProduct(e.target.value)}
              className="flex-1 min-w-[200px] h-9 rounded-lg border border-[var(--border)] bg-surface px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand">
              <option value="">— Produit acheté —</option>
              {productNames.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <span className="text-xs text-muted-foreground">→ proposer</span>
            <select value={oAddon} onChange={(e) => setOAddon(e.target.value)}
              className="flex-1 min-w-[200px] h-9 rounded-lg border border-[var(--border)] bg-surface px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand">
              <option value="">— Add-on —</option>
              {productNames.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <Button type="submit" size="sm" disabled={!oProduct || !oAddon || oProduct === oAddon}>
              <Plus size={13} strokeWidth={1.75} />
            </Button>
          </form>
          {offers.length > 0 && (
            <div className="space-y-1.5">
              {offers.map((o) => (
                <div key={o.id} className="flex items-center gap-2 text-sm">
                  <Badge tone="blue">{o.product_name}</Badge>
                  <span className="text-muted-foreground text-xs">→</span>
                  <Badge tone="emerald">{o.addon_name}</Badge>
                  <Button variant="ghost" size="sm" className="ml-auto text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void removeOffer(o.id)}>
                    <Trash2 size={12} strokeWidth={1.75} />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
