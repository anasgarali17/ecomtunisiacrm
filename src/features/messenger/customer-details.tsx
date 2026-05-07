import { Mail, MapPin, Hash, Tag, Package, ArrowLeft } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { safeName, formatDT, timeAgo } from '@/lib/utils'
import type { Conversation, Order } from '@/types'

interface Props {
  conversation: Conversation | null
  orders: Order[]
  onMobileBack?: () => void
}

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon size={14} strokeWidth={1.75} className="text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-sm text-foreground mt-0.5 break-words">{value}</div>
      </div>
    </div>
  )
}

export function CustomerDetails({ conversation, orders, onMobileBack }: Props) {
  if (!conversation) {
    return <div className="h-full border-l border-[var(--border)] bg-surface" />
  }
  const name = safeName(conversation.customerName)
  const customerOrders = orders.filter((o) => safeName(o.customerName) === name)

  return (
    <div className="h-full flex flex-col border-l border-[var(--border)] bg-surface overflow-y-auto">
      {/* Mobile-only back header */}
      {onMobileBack && (
        <div className="md:hidden h-14 px-3 flex items-center gap-2 border-b border-[var(--border)] sticky top-0 bg-surface z-10">
          <button
            type="button"
            onClick={onMobileBack}
            className="flex items-center justify-center size-9 -ml-1 rounded-md hover:bg-[var(--surface-2)] text-foreground"
            aria-label="Retour"
          >
            <ArrowLeft size={18} strokeWidth={1.75} />
          </button>
          <div className="text-sm font-semibold text-foreground truncate">Détails du client</div>
        </div>
      )}
      {/* Profile */}
      <div
        className="px-5 pt-6 pb-5 border-b border-[var(--border)] text-center"
        style={{ background: 'linear-gradient(180deg, rgba(0,120,255,0.08) 0%, rgba(0,120,255,0) 100%)' }}
      >
        <div
          className="mx-auto flex items-center justify-center text-lg font-semibold mb-3"
          style={{
            width: 64,
            height: 64,
            borderRadius: 999,
            background: 'linear-gradient(135deg, #00C6FF 0%, #0078FF 100%)',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(0, 120, 255, 0.25)',
          }}
        >
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="text-sm font-semibold text-foreground">{name}</div>
        <div className="text-[11px] text-muted-foreground mt-0.5">
          Actif {timeAgo(conversation.lastActive)}
        </div>
        <div className="flex justify-center gap-1.5 mt-3 flex-wrap">
          {conversation.tags.map((t) => (
            <Badge key={t} tone="neutral" className="text-[10px]">{t.replace(/_/g, ' ')}</Badge>
          ))}
        </div>
      </div>

      {/* Info */}
      <div className="px-5 py-4 border-b border-[var(--border)]">
        <h3 className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold mb-2">Informations</h3>
        <Row icon={Hash} label="PSID" value={<span className="font-mono text-xs">{conversation.psid}</span>} />
        <Row icon={Mail} label="Page" value={conversation.pageName ?? '—'} />
        <Row icon={MapPin} label="Statut" value={conversation.status} />
        <Row icon={Tag} label="Tags" value={conversation.tags.length ? conversation.tags.join(', ') : '—'} />
      </div>

      {/* Orders */}
      <div className="px-5 py-4 flex-1">
        <h3 className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold mb-3">
          Commandes ({customerOrders.length})
        </h3>
        {customerOrders.length === 0 && (
          <p className="text-xs text-muted-foreground">Aucune commande pour ce client.</p>
        )}
        <div className="space-y-2">
          {customerOrders.map((o) => (
            <div
              key={o.id}
              className="rounded-lg border border-[var(--border)] p-3 hover:border-[var(--border-strong)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Package size={13} className="text-muted-foreground shrink-0" />
                  <span className="text-xs font-mono text-foreground">{o.id}</span>
                </div>
                <span className="text-xs font-semibold text-foreground tabular">{formatDT(o.totalAmount)}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1.5 truncate">{o.product}</div>
              <div className="flex items-center justify-between mt-2">
                <Badge tone="neutral" className="text-[10px]">{o.status}</Badge>
                <span className="text-[11px] text-muted-foreground">{timeAgo(o.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
