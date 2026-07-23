// Vario CRM Fournisseurs — who the merchant buys from, with outstanding
// balances feeding the purchasing pipeline (Achats).
import { useEffect, useState } from 'react'
import { Factory, Plus, Trash2, Loader2, Phone, MapPin, Wallet } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'

export interface Supplier {
  id: number
  name: string
  phone: string | null
  category: string | null
  location: string | null
  balance_owed: number
  is_active: boolean
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')

  async function load() {
    if (!hasSupabase) { setLoading(false); return }
    setLoading(true)
    const { data, error: err } = await supabase!.from('suppliers').select('*').order('id')
    if (err) setError(err.message)
    setSuppliers((data ?? []).map((r: any) => ({ ...r, balance_owed: parseFloat(r.balance_owed) || 0 })))
    setLoading(false)
  }
  useEffect(() => { void load() }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase || !name.trim()) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase!.from('suppliers').insert({
      name: name.trim(), phone: phone.trim() || null,
      category: category.trim() || null, location: location.trim() || null,
    })
    setBusy(false)
    if (err) { setError(err.message); return }
    setName(''); setPhone(''); setCategory(''); setLocation('')
    await load()
  }

  async function toggle(s: Supplier) {
    if (!hasSupabase) return
    await supabase!.from('suppliers').update({ is_active: !s.is_active }).eq('id', s.id)
    await load()
  }

  async function remove(s: Supplier) {
    if (!hasSupabase) return
    if (!confirm(`Supprimer le fournisseur « ${s.name} » ?`)) return
    const { error: err } = await supabase!.from('suppliers').delete().eq('id', s.id)
    if (err) { setError(`Suppression impossible (achats liés ?) : ${err.message}`); return }
    await load()
  }

  async function setBalance(s: Supplier, value: string) {
    if (!hasSupabase) return
    const v = parseFloat(value)
    if (isNaN(v) || v === s.balance_owed) return
    await supabase!.from('suppliers').update({ balance_owed: v }).eq('id', s.id)
    await load()
  }

  const totalOwed = suppliers.reduce((sum, s) => sum + s.balance_owed, 0)

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Fournisseurs</h1>
        <p className="text-sm text-muted-foreground mt-1">Vos sources d'approvisionnement et soldes à payer.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard tone="blue"    icon={Factory} label="Fournisseurs" value={suppliers.length} />
        <KpiCard tone="emerald" icon={Factory} label="Actifs"       value={suppliers.filter((s) => s.is_active).length} />
        <KpiCard tone="amber"   icon={Wallet}  label="Total à payer" value={formatDT(totalOwed)} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>{error}</div>
      )}

      <Card>
        <CardContent className="p-4">
          <form onSubmit={add} className="flex items-end gap-3 flex-wrap">
            <div className="flex-1 min-w-[180px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nouveau fournisseur</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Grossiste Moncef Bey" />
            </div>
            <div className="w-[140px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Téléphone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optionnel" />
            </div>
            <div className="w-[150px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Catégorie</label>
              <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Électronique…" />
            </div>
            <div className="w-[150px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Localisation</label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tunis…" />
            </div>
            <Button type="submit" size="sm" disabled={busy || !name.trim()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={1.75} />}
              Ajouter
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        {loading ? (
          <CardContent className="py-16 text-center text-sm text-muted-foreground">Chargement…</CardContent>
        ) : suppliers.length === 0 ? (
          <CardContent className="py-16 text-center">
            <Factory size={28} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">Aucun fournisseur</div>
            <div className="text-xs text-muted-foreground mt-1">Ajoutez vos fournisseurs pour suivre achats et stock.</div>
          </CardContent>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {suppliers.map((s) => (
              <div key={s.id} className="px-4 sm:px-5 py-4 flex items-center gap-4 flex-wrap">
                <div
                  className="flex items-center justify-center shrink-0"
                  style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--purple-bg)', color: 'var(--purple-fg)' }}
                >
                  <Factory size={16} strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">{s.name}</span>
                    {s.category && <Badge tone="neutral">{s.category}</Badge>}
                    <Badge tone={s.is_active ? 'emerald' : 'neutral'} dot>{s.is_active ? 'Actif' : 'Archivé'}</Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                    {s.phone && <span><Phone size={10} className="inline -mt-0.5" /> {s.phone}</span>}
                    {s.location && <span><MapPin size={10} className="inline -mt-0.5" /> {s.location}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground">À payer</span>
                    <input
                      defaultValue={String(s.balance_owed)}
                      onBlur={(e) => void setBalance(s, e.target.value)}
                      className="w-[84px] h-8 rounded-md border border-[var(--border)] bg-surface px-2 text-sm text-right tabular focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                    <span className="text-[11px] text-muted-foreground">DT</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void toggle(s)}>
                    {s.is_active ? 'Archiver' : 'Réactiver'}
                  </Button>
                  <Button variant="ghost" size="sm" className="text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void remove(s)}>
                    <Trash2 size={13} strokeWidth={1.75} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
