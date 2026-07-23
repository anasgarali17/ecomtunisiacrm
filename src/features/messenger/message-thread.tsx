import { useState, useRef, useEffect } from 'react'
import { Send, Bot, UserCircle2, MoreHorizontal, Phone, ArrowLeft, Info, Trash2, ExternalLink, Megaphone, Paperclip } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn, safeName, initials, timeAgo } from '@/lib/utils'
import { supabase, hasSupabase } from '@/lib/supabase'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Conversation, Message } from '@/types'

// Shared Facebook reels/videos/posts arrive as facebook.com links (not playable
// media files), so we detect them by URL and render an "open on Facebook" card.
function fbLinkKind(url: string): 'reel' | 'video' | 'post' | null {
  if (/fb\.watch\//i.test(url)) return 'video'
  const m = url.match(/facebook\.com\/(reel|watch|videos|story|permalink|posts|share\/[a-z])/i)
  if (!m) return null
  const seg = m[1].toLowerCase()
  if (seg === 'reel') return 'reel'
  if (seg === 'watch' || seg === 'videos') return 'video'
  return 'post'
}
const FB_LABEL: Record<'reel' | 'video' | 'post', string> = {
  reel: 'Reel Facebook',
  video: 'Vidéo Facebook',
  post: 'Publication Facebook',
}

interface Props {
  conversation: Conversation | null
  messages: Message[]
  onMobileBack?: () => void
  onMobileShowDetails?: () => void
}

export function MessageThread({ conversation, messages, onMobileBack, onMobileShowDetails }: Props) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [pending, setPending] = useState<Message[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)

  // Drop optimistic items once the same text shows up in real messages.
  // Only depends on `messages` so adding to pending doesn't re-trigger.
  useEffect(() => {
    setPending((prev) =>
      prev.filter((p) => !messages.some((m) => m.from === 'human' && m.text === p.text)),
    )
  }, [messages])

  // Reset optimistic queue when switching conversations
  useEffect(() => { setPending([]) }, [conversation?.id])

  const sendMessage = async () => {
    const text = draft.trim()
    if (!text || !conversation || sending) return
    if (!hasSupabase) {
      setSendError('Supabase non configuré')
      return
    }
    if (!conversation.pageId) {
      setSendError('Page introuvable pour cette conversation')
      return
    }
    setSendError(null)

    // Optimistic insert + clear input immediately
    const tempId = `pending-${Date.now()}`
    const optimistic: Message = {
      id: tempId,
      conversationId: conversation.id,
      from: 'human',
      text,
      at: new Date().toISOString(),
    }
    setPending((prev) => [...prev, optimistic])
    setDraft('')

    setSending(true)
    const { data, error } = await supabase!.rpc('send_human_message', {
      p_psid: conversation.psid,
      p_page_id: conversation.pageId,
      p_text: text,
    })
    setSending(false)

    if (error) {
      setSendError(error.message)
      setPending((prev) => prev.filter((p) => p.id !== tempId))
      setDraft(text)
      return
    }
    if (data && (data as any).ok === false) {
      setSendError((data as any).error ?? 'Échec de l\'envoi')
      setPending((prev) => prev.filter((p) => p.id !== tempId))
      setDraft(text)
      return
    }
  }

  const pendingForThis = conversation
    ? pending.filter((p) => !messages.some((m) => m.from === 'human' && m.text === p.text))
    : []
  const allMessages: Message[] = conversation ? [...messages, ...pendingForThis] : messages
  const pendingIds = new Set(pendingForThis.map((p) => p.id))

  const openInMessenger = () => {
    if (!conversation?.pageId) return
    const url = `https://business.facebook.com/latest/inbox?asset_id=${conversation.pageId}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const deleteConversation = async () => {
    if (!conversation || !hasSupabase) return
    const ok = window.confirm(
      `Supprimer définitivement la conversation avec ${safeName(conversation.customerName)} ?\n\n` +
      `Les données seront supprimées de:\n` +
      `• ai_conversations\n` +
      `• escalated_psids\n` +
      `• order_extractions\n\n` +
      `Cette action est irréversible.`,
    )
    if (!ok) return

    const psid = conversation.psid
    const tasks = [
      supabase!.from('escalated_psids').delete().eq('psid', psid),
      supabase!.from('ai_conversations').delete().eq('psid', psid),
      supabase!.from('order_extractions').delete().eq('psid', psid),
    ]
    const results = await Promise.all(tasks)
    const firstErr = results.find((r) => r.error)?.error
    if (firstErr) {
      window.alert(`Échec de la suppression: ${firstErr.message}`)
    }
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [conversation?.id, allMessages.length])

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
    <div className="flex h-full min-h-0 flex-col bg-bg">
      {/* Header */}
      <div className="h-14 px-3 sm:px-5 flex items-center justify-between border-b border-[var(--border)] bg-surface gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onMobileBack && (
            <button
              type="button"
              onClick={onMobileBack}
              className="md:hidden flex items-center justify-center size-9 -ml-1 rounded-md hover:bg-[var(--surface-2)] text-foreground shrink-0"
              aria-label="Retour"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
          )}
          <div
            className="flex items-center justify-center text-[13px] font-semibold text-foreground shrink-0"
            style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
          >
            {initials(conversation.customerName)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground truncate">{name}</div>
            <div className="text-[11px] text-muted-foreground truncate">
              {conversation.pageName} · {timeAgo(conversation.lastActive)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {conversation.status === 'escalated' && <Badge tone="rose" className="hidden sm:inline-flex">Escaladée</Badge>}
          {conversation.status === 'open' && <Badge tone="emerald" dot className="hidden sm:inline-flex">En cours</Badge>}
          {conversation.status === 'completed' && <Badge tone="neutral" className="hidden sm:inline-flex">Terminée</Badge>}
          <Button
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            onClick={openInMessenger}
            disabled={!conversation.pageId}
            title="Ouvrir dans Facebook Business Suite (pour appeler)"
            aria-label="Appeler via Messenger"
          >
            <Phone size={16} strokeWidth={1.75} />
          </Button>
          {onMobileShowDetails && (
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={onMobileShowDetails}
              aria-label="Détails du client"
            >
              <Info size={16} strokeWidth={1.75} />
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Plus d'options">
                <MoreHorizontal size={16} strokeWidth={1.75} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={openInMessenger} disabled={!conversation.pageId}>
                <ExternalLink size={14} strokeWidth={1.75} className="mr-2" />
                Ouvrir dans Messenger
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(e) => { e.preventDefault(); void deleteConversation() }}
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 size={14} strokeWidth={1.75} className="mr-2" />
                Supprimer la conversation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        <div className="mt-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
        {(() => {
          const handoffIdx = allMessages.findIndex((m) => /HUMAN_SUPPORT_REQUIRED/i.test(m.text))
          return allMessages.map((m, i) => {
            const isCustomer = m.from === 'customer'
            const isHuman = m.from === 'human'
            const isPending = pendingIds.has(m.id)
            const showDivider = handoffIdx >= 0 && i === handoffIdx + 1
            return (
              <div key={m.id} className="space-y-4">
                {showDivider && (
                  <div className="flex items-center gap-3 my-2 select-none" aria-label="Reprise par un agent">
                    <div className="flex-1 h-px bg-[var(--border)]" />
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Pris en charge par un agent
                    </span>
                    <div className="flex-1 h-px bg-[var(--border)]" />
                  </div>
                )}
                <div className={cn('flex gap-2', isCustomer ? 'justify-start' : 'justify-end')}>
                  {isCustomer && (
                    <div
                      className="shrink-0 flex items-center justify-center text-[11px] font-semibold text-foreground self-end"
                      style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--surface-2)' }}
                    >
                      {initials(conversation.customerName)}
                    </div>
                  )}
                  <div className={cn('max-w-[78%] sm:max-w-[60%] flex flex-col', isCustomer ? 'items-start' : 'items-end')}>
                    {/* Ad referral card ("pub Facebook") */}
                    {m.referral && (
                      <div className="mb-1 max-w-full overflow-hidden rounded-xl border border-[var(--border)] bg-surface">
                        {m.referral.image && (
                          <img src={m.referral.image} alt="" loading="lazy" className="w-full max-h-40 object-cover" />
                        )}
                        <div className="px-3 py-2">
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--blue-fg)' }}>
                            <Megaphone size={11} strokeWidth={1.75} /> Publicité Facebook
                          </div>
                          {m.referral.title && (
                            <div className="text-xs text-foreground mt-0.5 line-clamp-2">{m.referral.title}</div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Media attachments: image / voice / video / shared FB link / file */}
                    {m.attachments?.map((a, ai) => {
                      const fb = fbLinkKind(a.url)
                      return (
                        <div key={ai} className="mb-1 max-w-full">
                          {fb === 'reel' || fb === 'video' ? (
                            <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-black max-w-[280px]">
                              <iframe
                                src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(a.url)}&show_text=false&width=280`}
                                className="block w-[280px] max-w-full border-0"
                                style={{ height: fb === 'reel' ? 420 : 210 }}
                                scrolling="no"
                                allowFullScreen
                                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                                loading="lazy"
                                title="Vidéo Facebook"
                              />
                              <a
                                href={a.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] hover:underline bg-surface"
                                style={{ color: 'var(--blue-fg)' }}
                              >
                                <ExternalLink size={11} strokeWidth={1.75} /> Ouvrir sur Facebook
                              </a>
                            </div>
                          ) : fb === 'post' ? (
                            <a
                              href={a.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-surface hover:bg-[var(--surface-2)] max-w-[280px]"
                            >
                              <div className="flex items-center justify-center size-9 rounded-lg shrink-0" style={{ background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}>
                                <ExternalLink size={16} strokeWidth={1.75} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-foreground">{FB_LABEL[fb]}</div>
                                <div className="text-[11px] text-muted-foreground">Ouvrir sur Facebook</div>
                              </div>
                            </a>
                          ) : a.type === 'image' || a.type === 'sticker' ? (
                            <a href={a.url} target="_blank" rel="noreferrer">
                              <img src={a.url} alt="" loading="lazy" className="max-w-full max-h-64 rounded-xl border border-[var(--border)] object-cover" />
                            </a>
                          ) : a.type === 'audio' ? (
                            <audio controls src={a.url} className="max-w-[240px]" />
                          ) : a.type === 'video' ? (
                            <video controls src={a.url} className="max-w-full max-h-64 rounded-xl border border-[var(--border)]" />
                          ) : (
                            <a
                              href={a.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-surface text-sm text-foreground hover:bg-[var(--surface-2)]"
                            >
                              <Paperclip size={14} strokeWidth={1.75} /> Fichier joint
                            </a>
                          )}
                        </div>
                      )
                    })}

                    {/* Text bubble (only when there's text) */}
                    {m.text && (
                      <div
                        className={cn(
                          'px-3.5 py-2 text-sm leading-relaxed transition-opacity',
                          isCustomer ? 'bg-surface text-foreground rounded-2xl rounded-bl-md border border-[var(--border)]' : '',
                        )}
                        style={
                          isCustomer
                            ? undefined
                            : {
                                background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
                                color: '#fff',
                                borderRadius: '18px 18px 4px 18px',
                                boxShadow: '0 1px 2px rgba(14, 45, 95, 0.18)',
                                opacity: isPending ? 0.7 : 1,
                              }
                        }
                      >
                        {m.text}
                      </div>
                    )}
                    <div className="flex items-center gap-1 mt-1 px-1 text-[10px] text-muted-foreground">
                      {!isCustomer && (isHuman ? <UserCircle2 size={10} /> : <Bot size={10} />)}
                      <span>
                        {!isCustomer && (isHuman ? 'Agent · ' : 'Bot · ')}
                        {isPending ? 'Envoi…' : timeAgo(m.at)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        })()}
        </div>
      </div>

      {/* Composer */}
      <div className="px-3 sm:px-5 py-3 border-t border-[var(--border)] bg-surface">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); void sendMessage() }}
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={sending ? 'Envoi…' : 'Écrire un message…'}
            disabled={sending}
            className="flex-1"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || sending}
            style={
              draft.trim() && !sending
                ? {
                    background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
                    color: '#fff',
                    border: 'none',
                  }
                : undefined
            }
          >
            <Send size={16} strokeWidth={1.75} />
          </Button>
        </form>
        <div className="flex items-center justify-between mt-2 px-1">
          <span className={cn('text-[11px]', sendError ? 'text-[var(--danger)]' : 'text-muted-foreground')}>
            {sendError ?? (conversation.status === 'human'
              ? 'Vous gérez cette conversation.'
              : 'Le bot répond automatiquement. Envoyez un message pour prendre la main.')}
          </span>
        </div>
      </div>
    </div>
  )
}
