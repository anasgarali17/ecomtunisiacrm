import { useState, useRef, useEffect } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Send, Bot, RotateCw, Sparkles, User } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface Msg {
  id: string
  from: 'user' | 'bot'
  text: string
  intent?: string
  confidence?: number
}

const INITIAL: Msg[] = [
  { id: 'm1', from: 'bot', text: 'Bonjour 👋 Je suis le bot Vario. Posez-moi une question pour tester ma réponse.' },
]

const SUGGESTIONS = [
  'Combien coûte les Airpods Pro 2 ?',
  'Avez-vous des smartwatches en stock ?',
  'Je veux annuler ma commande',
  'Livrez-vous à Sfax ?',
]

const INTENTS = ['price_inquiry', 'stock_check', 'cancel_order', 'shipping_info', 'greeting']

function fakeReply(text: string): Pick<Msg, 'text' | 'intent' | 'confidence'> {
  const t = text.toLowerCase()
  if (/prix|combien|cout|coût/.test(t))   return { text: 'Le prix est 25 DT + 7 DT livraison = 32 DT au total.', intent: 'price_inquiry', confidence: 0.94 }
  if (/stock|disponib|disp/.test(t))      return { text: 'Oui, l\'article est en stock dans nos 3 boutiques.', intent: 'stock_check', confidence: 0.88 }
  if (/annul/.test(t))                    return { text: 'Je transfère votre demande à un agent humain.', intent: 'cancel_order', confidence: 0.82 }
  if (/livr|expéd|sfax|sousse|tunis/.test(t)) return { text: 'Nous livrons partout en Tunisie en 24-48 h.', intent: 'shipping_info', confidence: 0.91 }
  if (/slm|salam|bonjour|hi|hello/.test(t))   return { text: 'Bonjour ! Comment puis-je vous aider ?', intent: 'greeting', confidence: 0.97 }
  return { text: 'Désolé, je n\'ai pas bien compris. Pouvez-vous reformuler ?', intent: 'unknown', confidence: 0.32 }
}

export default function SandboxPage() {
  const { t } = useI18n()
  const [messages, setMessages] = useState<Msg[]>(INITIAL)
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  function send(text: string) {
    if (!text.trim()) return
    const userMsg: Msg = { id: `u-${Date.now()}`, from: 'user', text }
    setMessages((prev) => [...prev, userMsg])
    setDraft('')
    setTimeout(() => {
      const reply = fakeReply(text)
      setMessages((prev) => [...prev, { id: `b-${Date.now()}`, from: 'bot', ...reply }])
    }, 450)
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('sandbox.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('sandbox.subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setMessages(INITIAL)}>
          <RotateCw size={14} strokeWidth={1.75} />
          Réinitialiser
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat */}
        <Card className="lg:col-span-2 flex flex-col" >
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center justify-center"
                  style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--brand-soft)', color: 'var(--brand)' }}
                >
                  <Bot size={16} strokeWidth={1.75} />
                </div>
                <div>
                  <CardTitle>Bot Vario</CardTitle>
                  <CardDescription>Mode simulation — aucun message réel envoyé</CardDescription>
                </div>
              </div>
              <Badge tone="emerald" dot>En ligne</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex flex-col" style={{ height: 480 }}>
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.map((m) => (
                <div key={m.id} className={cn('flex gap-2', m.from === 'user' ? 'justify-end' : 'justify-start')}>
                  {m.from === 'bot' && (
                    <div
                      className="shrink-0 flex items-center justify-center self-end"
                      style={{ width: 26, height: 26, borderRadius: 999, background: 'var(--brand-soft)', color: 'var(--brand)' }}
                    >
                      <Bot size={13} strokeWidth={1.75} />
                    </div>
                  )}
                  <div className={cn('max-w-[70%] flex flex-col', m.from === 'user' ? 'items-end' : 'items-start')}>
                    <div
                      className="px-3.5 py-2 text-sm leading-relaxed"
                      style={
                        m.from === 'user'
                          ? { background: 'var(--brand)', color: '#fff', borderRadius: '16px 16px 4px 16px' }
                          : { background: 'var(--surface-2)', color: 'var(--text-primary)', borderRadius: '16px 16px 16px 4px' }
                      }
                    >
                      {m.text}
                    </div>
                    {m.from === 'bot' && m.intent && (
                      <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-muted-foreground">
                        <Sparkles size={10} />
                        <span>{m.intent}</span>
                        {m.confidence != null && <span className="tabular">· {Math.round(m.confidence * 100)}%</span>}
                      </div>
                    )}
                  </div>
                  {m.from === 'user' && (
                    <div
                      className="shrink-0 flex items-center justify-center self-end"
                      style={{ width: 26, height: 26, borderRadius: 999, background: 'var(--surface-2)', color: 'var(--text-secondary)' }}
                    >
                      <User size={13} strokeWidth={1.75} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="px-5 py-3 border-t border-[var(--border)]">
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => { e.preventDefault(); send(draft) }}
              >
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Tapez un message comme un client…"
                  className="flex-1"
                />
                <Button type="submit" size="icon" disabled={!draft.trim()}>
                  <Send size={16} strokeWidth={1.75} />
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>

        {/* Side panel */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Suggestions</CardTitle>
              <CardDescription>Cliquez pour tester rapidement.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="w-full text-left text-sm text-foreground rounded-lg border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-2)] hover:border-[var(--border-strong)] transition-colors"
                >
                  {s}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Intents reconnus</CardTitle>
              <CardDescription>Modèle entraîné sur ces classes.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {INTENTS.map((i) => (
                <Badge key={i} tone="neutral">{i}</Badge>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
