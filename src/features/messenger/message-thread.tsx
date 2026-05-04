import { useState, useRef, useEffect } from 'react'
import { Send, Bot, UserCircle2, MoreHorizontal, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import type { Conversation, Message } from '@/types'

interface Props {
  conversation: Conversation | null
  messages: Message[]
}

export function MessageThread({ conversation, messages }: Props) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [conversation?.id, messages.length])

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center bg-bg">
        <div className="text-center">
          <div
            className="mx-auto flex items-center justify-center mb-3"
            style={{ width: 56, height: 56, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)' }}
          >
            <Bot size={24} strokeWidth={1.75} />
          </div>
          <p className="text-sm text-muted-foreground">Sélectionnez une conversation pour commencer.</p>
        </div>
      </div>
    )
  }

  const name = safeName(conversation.customerName)

  return (
    <div className="flex h-full flex-col bg-bg">
      {/* Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-[var(--border)] bg-surface">
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center text-[13px] font-semibold text-foreground"
            style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
          >
            {initials(conversation.customerName)}
          </div>
          <div>
            <div className="text-sm font-semibold text-foreground">{name}</div>
            <div className="text-[11px] text-muted-foreground">
              {conversation.pageName} · {timeAgo(conversation.lastActive)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {conversation.status === 'escalated' && <Badge tone="rose">Escaladée</Badge>}
          {conversation.status === 'open' && <Badge tone="emerald" dot>En cours</Badge>}
          {conversation.status === 'completed' && <Badge tone="neutral">Terminée</Badge>}
          <Button variant="ghost" size="icon"><Phone size={16} strokeWidth={1.75} /></Button>
          <Button variant="ghost" size="icon"><MoreHorizontal size={16} strokeWidth={1.75} /></Button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {messages.map((m) => {
          const isCustomer = m.from === 'customer'
          const isHuman = m.from === 'human'
          return (
            <div key={m.id} className={cn('flex gap-2', isCustomer ? 'justify-start' : 'justify-end')}>
              {isCustomer && (
                <div
                  className="shrink-0 flex items-center justify-center text-[11px] font-semibold text-foreground self-end"
                  style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--surface-2)' }}
                >
                  {initials(conversation.customerName)}
                </div>
              )}
              <div className={cn('max-w-[60%] flex flex-col', isCustomer ? 'items-start' : 'items-end')}>
                <div
                  className={cn(
                    'px-3.5 py-2 text-sm leading-relaxed',
                    isCustomer ? 'bg-surface text-foreground rounded-2xl rounded-bl-md border border-[var(--border)]' : '',
                  )}
                  style={
                    isCustomer
                      ? undefined
                      : {
                          background: isHuman ? 'var(--purple-bg)' : 'var(--brand)',
                          color: isHuman ? 'var(--purple-fg)' : '#fff',
                          borderRadius: '16px 16px 4px 16px',
                        }
                  }
                >
                  {m.text}
                </div>
                <div className="flex items-center gap-1 mt-1 px-1 text-[10px] text-muted-foreground">
                  {!isCustomer && (isHuman ? <UserCircle2 size={10} /> : <Bot size={10} />)}
                  <span>{!isCustomer && (isHuman ? 'Agent · ' : 'Bot · ')}{timeAgo(m.at)}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Composer */}
      <div className="px-5 py-3 border-t border-[var(--border)] bg-surface">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); setDraft('') }}
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Écrire un message…"
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={!draft.trim()}>
            <Send size={16} strokeWidth={1.75} />
          </Button>
        </form>
        <div className="flex items-center justify-between mt-2 px-1">
          <span className="text-[11px] text-muted-foreground">Le bot répond automatiquement. Prendre la main pour escalader.</span>
          <button className="text-[11px] font-medium text-[var(--brand)] hover:underline">Prendre la main</button>
        </div>
      </div>
    </div>
  )
}
