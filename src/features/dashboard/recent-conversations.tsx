import { ArrowUpRight } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/context/data-context'
import { initials, safeName, timeAgo } from '@/lib/utils'

const STATUS_DOT: Record<string, string> = {
  open:       'var(--success)',
  escalated:  'var(--danger)',
  human:      'var(--brand)',
  completed:  'var(--text-muted)',
}

export function RecentConversations() {
  const { conversations } = useData()
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Conversations récentes</CardTitle>
          <button
            className="inline-flex items-center gap-1 text-sm font-medium transition-colors"
            style={{ color: 'var(--brand)' }}
          >
            Voir tout
            <ArrowUpRight size={13} strokeWidth={2} />
          </button>
        </div>
      </CardHeader>

      <div className="px-2 pb-2">
        {conversations.slice(0, 5).map((conv) => (
          <div
            key={conv.id}
            className="flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-colors hover:bg-surface-2"
          >
            {/* Avatar with status dot */}
            <div className="relative flex-shrink-0">
              <div
                className="flex items-center justify-center"
                style={{
                  width: 36, height: 36, borderRadius: 999,
                  background: 'var(--blue-bg)', color: 'var(--blue-fg)',
                  fontSize: 13, fontWeight: 600,
                }}
              >
                {initials(conv.customerName)}
              </div>
              <span
                className="absolute"
                style={{
                  right: -1, bottom: -1, width: 10, height: 10, borderRadius: 999,
                  background: STATUS_DOT[conv.status] || 'var(--text-muted)',
                  boxShadow: '0 0 0 2px var(--surface)',
                }}
              />
            </div>

            {/* Body */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-foreground truncate">
                  {safeName(conv.customerName)}
                </span>
                <span className="text-xs text-text-muted tabular flex-shrink-0">
                  {timeAgo(conv.lastActive)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {conv.lastMessage}
              </p>
            </div>

            {/* Page tag */}
            <Badge tone="neutral" className="hidden xl:inline-flex flex-shrink-0">
              {conv.pageName?.split(' ').pop() || '—'}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  )
}
