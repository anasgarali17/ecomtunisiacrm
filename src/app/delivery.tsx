// Vario CRM Livraison — register courier companies, set a
// default COD fee and override it per governorate. Tunisia-adapted.
import { useEffect, useState } from 'react'
import { Truck, Plus, Trash2, Loader2, MapPin, Phone } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { formatDT } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'

const GOVERNORATES = [
  'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa', 'Jendouba', 'Kairouan',
  'Kasserine', 'Kébili', 'Le Kef', 'Mahdia', 'La Manouba', 'Médenine', 'Monastir',
  'Nabeul', 'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
]

interface Company {
  id: number
  name: string
  phone: string | null
  default_fee: number
  is_active: boolean
}
interface CityFee { id: number; company_id: number; governorate: string; fee: number }

export default function DeliveryPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [fees, setFees] = useState<CityFee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newFee, setNewFee] = useState('7')

  async function load() {
    if (!hasSupabase) { setLoading(false); return }
    setLoading(true)
    const [c, f] = await Promise.all([
      supabase!.from('delivery_companies').select('*').order('id'),
      supabase!.from('delivery_city_fees').select('*'),
    ])
    setCompanies((c.data ?? []).map((r: any) => ({ ...r, default_fee: parseFloat(r.default_fee) || 0 })))
    setFees((f.data ?? []).map((r: any) => ({ ...r, fee: parseFloat(r.fee) || 0 })))
    if (c.error) setError(c.error.message)
    setLoading(false)
  }
  useEffect(() => { void load() }, [])

  async function addCompany(e: React.FormEvent) {
    e.preventDefault()
    if (!hasSupabase || !newName.trim()) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase!.from('delivery_companies').insert({
      name: newName.trim(), phone: newPhone.trim() || null, default_fee: parseFloat(newFee) || 7,
    })
    setBusy(false)
    if (err) { setError(err.message); return }
    setNewName(''); setNewPhone(''); setNewFee('7')
    await load()
  }

  async function toggleActive(c: Company) {
    if (!hasSupabase) return
    await supabase!.from('delivery_companies').update({ is_active: !c.is_active }).eq('id', c.id)
    await load()
  }

  async function removeCompany(c: Company) {
    if (!hasSupabase) return
    if (!confirm(`Supprimer « ${c.name} » et ses tarifs par zone ?`)) return
    await supabase!.from('delivery_companies').delete().eq('id', c.id)
    await load()
  }

  async function setCityFee(companyId: number, governorate: string, value: string) {
    if (!hasSupabase) return
    const fee = parseFloat(value)
    const existing = fees.find((f) => f.company_id === companyId && f.governorate === governorate)
    if (!value.trim() || isNaN(fee)) {
      if (existing) await supabase!.from('delivery_city_fees').delete().eq('id', existing.id)
    } else if (existing) {
      await supabase!.from('delivery_city_fees').update({ fee }).eq('id', existing.id)
    } else {
      await supabase!.from('delivery_city_fees').insert({ company_id: companyId, governorate, fee })
    }
    await load()
  }

  const activeCount = companies.filter((c) => c.is_active).length

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Livraison</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Sociétés de livraison, frais par défaut et tarifs par gouvernorat.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard tone="blue"    icon={Truck}  label="Sociétés"        value={companies.length} />
        <KpiCard tone="emerald" icon={Truck}  label="Actives"         value={activeCount} />
        <KpiCard tone="amber"   icon={MapPin} label="Tarifs par zone" value={fees.length} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>{error}</div>
      )}

      <Card>
        <CardContent className="p-4">
          <form onSubmit={addCompany} className="flex items-end gap-3 flex-wrap">
            <div className="flex-1 min-w-[200px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nouvelle société</label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex : First Delivery" />
            </div>
            <div className="w-[160px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Téléphone</label>
              <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Optionnel" />
            </div>
            <div className="w-[130px] space-y-1.5">
              <label className="text-xs font-medium text-foreground">Frais défaut (DT)</label>
              <Input type="number" step="0.5" min="0" value={newFee} onChange={(e) => setNewFee(e.target.value)} />
            </div>
            <Button type="submit" size="sm" disabled={busy || !newName.trim()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={1.75} />}
              Ajouter
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Chargement…</CardContent></Card>
      ) : companies.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Truck size={28} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">Aucune société de livraison</div>
            <div className="text-xs text-muted-foreground mt-1">Ajoutez vos partenaires COD pour router les commandes.</div>
          </CardContent>
        </Card>
      ) : (
        companies.map((c) => {
          const cFees = fees.filter((f) => f.company_id === c.id)
          return (
            <Card key={c.id}>
              <div className="px-4 sm:px-5 py-4 flex items-center gap-3 flex-wrap border-b border-[var(--border)]">
                <div
                  className="flex items-center justify-center shrink-0"
                  style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                >
                  <Truck size={16} strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{c.name}</span>
                    <Badge tone={c.is_active ? 'emerald' : 'neutral'} dot>{c.is_active ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Frais par défaut : {formatDT(c.default_fee)}
                    {c.phone && <> · <Phone size={10} className="inline -mt-0.5" /> {c.phone}</>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => void toggleActive(c)}>
                    {c.is_active ? 'Désactiver' : 'Activer'}
                  </Button>
                  <Button variant="ghost" size="sm" className="text-[var(--danger)] hover:bg-[var(--rose-bg)]" onClick={() => void removeCompany(c)}>
                    <Trash2 size={13} strokeWidth={1.75} />
                  </Button>
                </div>
              </div>
              <CardContent className="p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                  Tarifs par gouvernorat (vide = frais par défaut)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                  {GOVERNORATES.map((g) => {
                    const f = cFees.find((x) => x.governorate === g)
                    return (
                      <div key={g} className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground flex-1 truncate" title={g}>{g}</span>
                        <input
                          defaultValue={f ? String(f.fee) : ''}
                          placeholder={String(c.default_fee)}
                          onBlur={(e) => { if (e.target.value !== (f ? String(f.fee) : '')) void setCityFee(c.id, g, e.target.value) }}
                          className="w-[64px] h-7 rounded-md border border-[var(--border)] bg-surface px-2 text-xs text-right tabular focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )
        })
      )}
    </div>
  )
}
