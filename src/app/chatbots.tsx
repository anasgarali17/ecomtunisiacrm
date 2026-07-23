import { useEffect, useState } from 'react'
import { Bot, Plus, X, Pencil, Trash2, AlertCircle, Power, Facebook } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { supabase, hasSupabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-context'
import type { Chatbot } from '@/types'

interface DbChatbot {
  id: string
  owner_id: string | null
  name: string
  description: string | null
  system_prompt: string | null
  language: string
  is_active: boolean
  created_at: string
  updated_at: string
}

interface PageRef {
  id: string
  name: string | null
  chatbot_id: string | null
  is_active: boolean
}

function mapBot(r: DbChatbot, pages: PageRef[]): Chatbot {
  return {
    id: r.id,
    ownerId: r.owner_id,
    name: r.name,
    description: r.description,
    systemPrompt: r.system_prompt,
    language: r.language,
    isActive: r.is_active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    pageCount: pages.filter((p) => p.chatbot_id === r.id).length,
  }
}

export default function ChatbotsPage() {
  const { user } = useAuth()
  const [bots, setBots] = useState<Chatbot[]>([])
  const [pages, setPages] = useState<PageRef[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Chatbot | null>(null)
  const [creating, setCreating] = useState(false)

  const refresh = async () => {
    if (!hasSupabase || !supabase) return
    setLoading(true)
    setError(null)
    const [{ data: botsData, error: bErr }, { data: pagesData, error: pErr }] = await Promise.all([
      supabase.from('chatbots').select('*').order('created_at', { ascending: false }),
      supabase.from('pages').select('id,name,chatbot_id,is_active'),
    ])
    setLoading(false)
    if (bErr) { setError(bErr.message); return }
    if (pErr) { setError(pErr.message); return }
    const p = (pagesData ?? []) as PageRef[]
    setPages(p)
    setBots(((botsData ?? []) as DbChatbot[]).map((b) => mapBot(b, p)))
  }

  useEffect(() => { void refresh() }, [])

  const onDelete = async (id: string) => {
    if (!hasSupabase || !supabase) return
    if (!confirm('Supprimer ce chatbot ? Les pages assignées seront déconnectées.')) return
    const { error } = await supabase.from('chatbots').delete().eq('id', id)
    if (error) { setError(error.message); return }
    await refresh()
  }

  const openNew = () => {
    setEditing({
      id: '',
      ownerId: user?.id ?? null,
      name: '',
      description: '',
      systemPrompt: '',
      language: 'fr',
      isActive: true,
      createdAt: '',
      updatedAt: '',
    })
    setCreating(true)
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Chatbots</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configurez vos chatbots et assignez-leur les pages Facebook.
          </p>
        </div>
        <Button
          size="sm"
          onClick={openNew}
          style={{
            background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
            color: '#fff',
            border: 'none',
          }}
        >
          <Plus size={14} strokeWidth={1.75} />
          Nouveau chatbot
        </Button>
      </div>

      {error && (
        <Card style={{ borderColor: 'var(--danger)' }}>
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle size={16} className="text-[var(--danger)] mt-0.5 shrink-0" />
            <div className="text-sm text-foreground">{error}</div>
          </CardContent>
        </Card>
      )}

      {bots.length === 0 && !loading && (
        <Card>
          <CardContent className="p-8 text-center">
            <div
              className="mx-auto flex items-center justify-center mb-3"
              style={{ width: 56, height: 56, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Bot size={24} strokeWidth={1.75} />
            </div>
            <p className="text-sm text-foreground font-semibold">Aucun chatbot configuré</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
              Créez un chatbot pour définir une personnalité, des règles de réponse, puis assignez-lui des pages Facebook depuis l'écran <span className="font-medium text-foreground">Pages</span>.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {bots.map((b) => {
          const linkedPages = pages.filter((p) => p.chatbot_id === b.id)
          return (
            <Card key={b.id} className="hover:border-[var(--border-strong)] transition-colors">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)' }}
                    >
                      <Bot size={20} strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate">{b.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{b.description ?? '—'}</div>
                    </div>
                  </div>
                  {b.isActive
                    ? <Badge tone="emerald" dot>Actif</Badge>
                    : <Badge tone="neutral">Inactif</Badge>}
                </div>

                <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Langue</span>
                    <span className="font-mono text-foreground uppercase">{b.language}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Pages assignées</span>
                    <span className="font-semibold text-foreground">{b.pageCount ?? 0}</span>
                  </div>
                  {linkedPages.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {linkedPages.slice(0, 4).map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[var(--blue-bg)] text-[var(--blue-fg)]">
                          <Facebook size={9} strokeWidth={2} />
                          {p.name ?? p.id.slice(-6)}
                        </span>
                      ))}
                      {linkedPages.length > 4 && (
                        <span className="text-[10px] text-muted-foreground">+{linkedPages.length - 4}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => { setEditing(b); setCreating(false) }}>
                    <Pencil size={13} strokeWidth={1.75} className="mr-1" />
                    Modifier
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void onDelete(b.id)}>
                    <Trash2 size={13} strokeWidth={1.75} className="mr-1 text-[var(--danger)]" />
                    <span className="text-[var(--danger)]">Supprimer</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {editing && (
        <ChatbotEditor
          bot={editing}
          isNew={creating}
          onClose={() => { setEditing(null); setCreating(false) }}
          onSaved={async () => { setEditing(null); setCreating(false); await refresh() }}
        />
      )}
    </div>
  )
}

function ChatbotEditor({
  bot,
  isNew,
  onClose,
  onSaved,
}: {
  bot: Chatbot
  isNew: boolean
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [name, setName] = useState(bot.name)
  const [description, setDescription] = useState(bot.description ?? '')
  const [systemPrompt, setSystemPrompt] = useState(bot.systemPrompt ?? '')
  const [language, setLanguage] = useState(bot.language)
  const [isActive, setIsActive] = useState(bot.isActive)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const onSave = async () => {
    setErr(null)
    if (!name.trim()) { setErr('Le nom est obligatoire.'); return }
    if (!hasSupabase || !supabase) { setErr('Supabase non configuré.'); return }
    setBusy(true)
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      system_prompt: systemPrompt.trim() || null,
      language,
      is_active: isActive,
      ...(isNew ? { owner_id: bot.ownerId } : {}),
    }
    const q = isNew
      ? supabase.from('chatbots').insert(payload)
      : supabase.from('chatbots').update(payload).eq('id', bot.id)
    const { error } = await q
    setBusy(false)
    if (error) { setErr(error.message); return }
    await onSaved()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(15, 23, 42, 0.55)' }}
      onClick={() => !busy && onClose()}
    >
      <div
        className="bg-background rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        style={{ border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Bot size={16} strokeWidth={1.75} />
              {isNew ? 'Nouveau chatbot' : 'Modifier le chatbot'}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Définissez la personnalité et le comportement. Vous pourrez ensuite assigner des pages depuis l'écran Pages.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Fermer">
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4 overflow-y-auto">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">Nom *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Bot Mobile City Tunis"
              disabled={busy}
              className="w-full text-sm px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Bot principal pour les commandes en ligne…"
              disabled={busy}
              className="w-full text-sm px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Langue principale</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={busy}
                className="w-full text-sm px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
              >
                <option value="fr">Français</option>
                <option value="ar">العربية</option>
                <option value="en">English</option>
                <option value="mixed">Mixte (FR + Tunisien)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Statut</label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-md border border-[var(--border)] cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  disabled={busy}
                />
                <Power size={14} strokeWidth={1.75} />
                {isActive ? 'Actif (répond aux messages)' : 'Inactif'}
              </label>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Instructions système (system prompt)
            </label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={`Tu es un assistant Mobile City. Réponds en français/tunisien.\nProduits: Airpods Pro 2 (25 DT), Smartwatch Y68 (17.9 DT)…\nDemande nom + adresse + téléphone pour finaliser une commande.`}
              disabled={busy}
              rows={8}
              className="w-full text-xs font-mono px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)] resize-none"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Ces instructions seront envoyées à l'IA à chaque message. Décrivez le ton, le catalogue, les règles métier.
            </p>
          </div>

          {err && (
            <div className="text-xs px-3 py-2 rounded-md flex items-start gap-2"
              style={{ background: 'var(--danger-bg, #FEE2E2)', color: 'var(--danger)' }}>
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-end gap-2 bg-[var(--brand-soft)]">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={busy}>Annuler</Button>
          <Button
            size="sm"
            onClick={() => void onSave()}
            disabled={busy || !name.trim()}
            style={{
              background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
              color: '#fff',
              border: 'none',
            }}
          >
            {busy ? 'Enregistrement…' : isNew ? 'Créer le chatbot' : 'Enregistrer'}
          </Button>
        </div>
      </div>
    </div>
  )
}
