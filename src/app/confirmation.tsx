// Vario CRM Confirmation — the queue merged with the chatbot: the Messenger bot is
// the FIRST confirmation agent — it collects name/phone/region and auto-confirms
// orders end-to-end. This queue shows what the bot could NOT finish: extractions
// still missing data or awaiting human validation. Agents call / WhatsApp the
// customer, then confirm (creates the customer_orders row) or cancel.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Phone, MessageSquare, CheckCircle, XCircle, Bot, Clock, Loader2, UserRound, RefreshCw,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { KpiCard } from '@/components/ui/kpi-card'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'

interface QueueItem {
  psid: string
  firstName: string | null
  phone: string | null
  address: string | null
  products: string | null
  messengerName: string | null
  pageId: string | null
  updatedAt: string | null
}

interface Stats {
  botConfirmedToday: number
  botConfirmedTotal: number
  pending: number
  cancelled: number
}

export default function ConfirmationPage() {
  const navigate = useNavigate()
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [offers, setOffers] = useState<{ product_name: string; addon_name: string }[]>([])
  const [stats, setStats] = useState<Stats>({ botConfirmedToday: 0, botConfirmedTotal: 0, pending: 0, cancelled: 0 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    if (!hasSupabase) { setLoading(false); return }
    setLoading(true)
    const [extRes, convRes, ordRes, offerRes] = await Promise.all([
      supabase!.from('order_extractions').select('psid,first_name,phone,address,products,confirmation_status,updated_at'),
      supabase!.from('ai_conversations').select('psid,customer_name,page_id'),
      supabase!.from('customer_orders').select('id,order_date'),
      supabase!.from('upsell_offers').select('product_name,addon_name'),
    ])
    setOffers(offerRes.data ?? [])
    const nameByPsid = new Map<string, { name: string | null; pageId: string | null }>()
    for (const c of convRes.data ?? []) {
      nameByPsid.set(String(c.psid), { name: c.customer_name ?? null, pageId: c.page_id ? String(c.page_id) : null })
    }
    const ext = extRes.data ?? []
    const pending = ext.filter((e) => e.confirmation_status === 'pending')
    const cancelled = ext.filter((e) => e.confirmation_status === 'cancelled')
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const orders = ordRes.data ?? []
    setStats({
      botConfirmedToday: orders.filter((o) => o.order_date && new Date(o.order_date) >= today).length,
      botConfirmedTotal: orders.length,
      pending: pending.length,
      cancelled: cancelled.length,
    })
    setQueue(
      pending
        .map((e) => {
          const info = nameByPsid.get(String(e.psid))
          const products = typeof e.products === 'string' ? e.products : (e.products ? String(e.products) : null)
          return {
            psid: String(e.psid),
            firstName: e.first_name ?? null,
            phone: e.phone ?? null,
            address: e.address ?? null,
            products,
            messengerName: info?.name ?? null,
            pageId: info?.pageId ?? null,
            updatedAt: e.updated_at ?? null,
          }
        })
        .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')),
    )
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function confirm(item: QueueItem) {
    if (!hasSupabase || !item.products) return
    setBusy(item.psid)
    setError(null)
    try {
      const inserts = item.products.split(' + ').map((p) => ({
        page_id: item.pageId, psid: item.psid, product_name: p.trim(),
        order_date: new Date().toISOString(), status: 'confirmed',
      }))
      const { error: e1 } = await supabase!.from('customer_orders').insert(inserts)
      if (e1) throw e1
      const { error: e2 } = await supabase!.from('order_extractions')
        .update({ confirmation_status: 'confirmed', updated_at: new Date().toISOString() })
        .eq('psid', item.psid)
      if (e2) throw e2
      await load()
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setBusy(null)
    }
  }

  async function cancel(item: QueueItem) {
    if (!hasSupabase) return
    setBusy(item.psid)
    setError(null)
    try {
      const { error: e } = await supabase!.from('order_extractions')
        .update({ confirmation_status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('psid', item.psid)
      if (e) throw e
      await load()
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setBusy(null)
    }
  }

  const confirmRate = stats.botConfirmedTotal + stats.cancelled > 0
    ? Math.round((stats.botConfirmedTotal / (stats.botConfirmedTotal + stats.cancelled)) * 100)
    : null

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Confirmation</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Le chatbot confirme automatiquement — cette file contient ce qu'il n'a pas pu finaliser.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={14} strokeWidth={1.75} className={cn(loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="emerald" icon={Bot}         label="Auto-confirmées (aujourd'hui)" value={stats.botConfirmedToday} />
        <KpiCard tone="blue"    icon={CheckCircle} label="Confirmées (total)"            value={stats.botConfirmedTotal} hint={confirmRate !== null ? `${confirmRate}% taux` : undefined} />
        <KpiCard tone="amber"   icon={Clock}       label="En attente d'appel"            value={stats.pending} />
        <KpiCard tone="purple"  icon={UserRound}   label="Annulées"                      value={stats.cancelled} />
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--rose-bg)', color: 'var(--rose-fg)' }}>
          {error}
        </div>
      )}

      <Card>
        {loading ? (
          <CardContent className="py-16 text-center text-sm text-muted-foreground">Chargement…</CardContent>
        ) : queue.length === 0 ? (
          <CardContent className="py-16 text-center">
            <Bot size={28} strokeWidth={1.5} className="mx-auto text-muted-foreground mb-3" />
            <div className="text-sm font-medium text-foreground">File vide — le bot gère tout 🎉</div>
            <div className="text-xs text-muted-foreground mt-1">
              Les commandes incomplètes captées par le chatbot apparaîtront ici pour un rappel humain.
            </div>
          </CardContent>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {queue.map((item) => {
              const missing: string[] = []
              if (!item.firstName) missing.push('nom')
              if (!item.phone) missing.push('téléphone')
              if (!item.address) missing.push('zone')
              if (!item.products) missing.push('produit')
              const canConfirm = !!item.products
              const displayName = safeName(item.messengerName ?? item.firstName)
              return (
                <div key={item.psid} className="px-4 sm:px-5 py-4 flex items-center gap-4 flex-wrap">
                  <div
                    className="flex items-center justify-center text-[12px] font-semibold shrink-0"
                    style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--amber-bg)', color: 'var(--amber-fg)' }}
                  >
                    {initials(displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">{displayName}</span>
                      {item.products
                        ? <Badge tone="blue">{item.products}</Badge>
                        : <Badge tone="rose" dot>produit inconnu</Badge>}
                      {missing.length > 0 && (
                        <Badge tone="amber" dot>manque : {missing.join(', ')}</Badge>
                      )}
                      {item.products && offers
                        .filter((of) => item.products!.toLowerCase().includes(of.product_name.toLowerCase()))
                        .slice(0, 1)
                        .map((of) => (
                          <Badge key={of.addon_name} tone="purple" title="Offre upsell — à proposer pendant l'appel">
                            💡 proposer {of.addon_name}
                          </Badge>
                        ))}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {item.phone ?? 'pas de téléphone'}
                      {item.address ? ` · ${item.address}` : ''}
                      {item.updatedAt ? ` · ${timeAgo(item.updatedAt)}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.phone && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => { window.location.href = `tel:${item.phone}` }} title="Appeler">
                          <Phone size={13} strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="outline" size="sm"
                          onClick={() => window.open(`https://wa.me/216${item.phone}`, '_blank', 'noopener')}
                          title="WhatsApp"
                        >
                          WA
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline" size="sm"
                      onClick={() => navigate(`/messenger?psid=${encodeURIComponent(item.psid)}`)}
                      title="Voir la conversation Messenger"
                    >
                      <MessageSquare size={13} strokeWidth={1.75} />
                    </Button>
                    <Button
                      variant="default" size="sm"
                      disabled={!canConfirm || busy === item.psid}
                      onClick={() => void confirm(item)}
                      title={canConfirm ? 'Confirmer la commande' : 'Produit requis pour confirmer'}
                    >
                      {busy === item.psid ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} strokeWidth={1.75} />}
                      Confirmer
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      disabled={busy === item.psid}
                      onClick={() => void cancel(item)}
                      className="text-[var(--danger)] hover:bg-[var(--rose-bg)]"
                      title="Annuler"
                    >
                      <XCircle size={13} strokeWidth={1.75} />
                    </Button>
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
