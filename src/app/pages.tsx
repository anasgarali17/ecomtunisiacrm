import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/context/i18n-context'
import { Facebook, Plus, Power, RefreshCw, AlertCircle, Check, UserCheck, KeyRound, ExternalLink, X } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { supabase, hasSupabase } from '@/lib/supabase'
import { loadFB, loginWithFacebook, subscribePage, unsubscribePage, validatePageToken, fetchUserPages, type PageTokenInfo } from '@/lib/facebook-sdk'
import { backfillConversations, refreshNames, exchangeToken } from '@/lib/meta-api'

interface DbPage {
  id: string
  name: string | null
  access_token: string | null
  owner_fb_user_id: string | null
  is_active: boolean
  subscribed_at: string | null
}

export default function PagesPage() {
  const { t } = useI18n()
  const [pages, setPages] = useState<DbPage[]>([])
  const [loading, setLoading] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [sdkStatus, setSdkStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [sdkError, setSdkError] = useState<string | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualPageId, setManualPageId] = useState('')
  const [manualToken, setManualToken] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [manualError, setManualError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerPages, setPickerPages] = useState<PageTokenInfo[]>([])
  const [pickerSelected, setPickerSelected] = useState<Set<string>>(new Set())
  const [pickerBusy, setPickerBusy] = useState(false)
  const [pickerError, setPickerError] = useState<string | null>(null)
  const [pickerFbUser, setPickerFbUser] = useState<string | null>(null)

  const refresh = async () => {
    if (!hasSupabase) return
    setLoading(true)
    const { data, error } = await supabase!
      .from('pages')
      .select('id,name,access_token,owner_fb_user_id,is_active,subscribed_at')
      .order('name', { ascending: true })
    setLoading(false)
    if (error) setError(error.message)
    else setPages((data ?? []) as DbPage[])
  }

  useEffect(() => { void refresh() }, [])

  useEffect(() => {
    let cancelled = false
    setSdkStatus('loading')
    setSdkError(null)
    loadFB()
      .then(() => { if (!cancelled) setSdkStatus('ready') })
      .catch((e: any) => {
        if (cancelled) return
        setSdkStatus('error')
        setSdkError(e?.message ?? String(e))
      })
    return () => { cancelled = true }
  }, [])

  const onConnect = async () => {
    setError(null)
    setConnecting(true)
    try {
      const { shortLivedToken, fbUserId } = await loginWithFacebook()

      // Prefer the server-side exchange: it swaps the 1-hour token for a 60-day
      // long-lived token and returns long-lived page tokens. Falls back to the
      // client-side short-lived listing when the exchange isn't available yet
      // (e.g. FB_APP_SECRET not configured on the Edge Function).
      let list: PageTokenInfo[] = []
      let longLived = false
      let exchangeErr: string | null = null
      try {
        const exchanged = await exchangeToken(shortLivedToken, fbUserId)
        if (exchanged.ok && exchanged.pages?.length) {
          list = exchanged.pages.map((p) => ({
            id: p.id,
            name: p.name,
            access_token: p.access_token,
            tasks: p.has_messaging ? ['MESSAGING'] : [],
          }))
          longLived = true
        } else {
          exchangeErr = exchanged.error ?? 'échange sans pages'
        }
      } catch (e: any) {
        exchangeErr = e?.message ?? String(e)
      }
      if (list.length === 0) {
        list = await fetchUserPages(shortLivedToken)
      }

      if (list.length === 0) {
        setError('Aucune page trouvée. Assurez-vous d\'être administrateur d\'au moins une page Facebook.')
        return
      }
      if (!longLived && exchangeErr) {
        // Connect still works via short-lived tokens, but surface WHY the 60-day
        // exchange did not run so the token-expiry issue can be diagnosed.
        setError(`⚠️ Échange 60 jours indisponible (${exchangeErr}). Tokens de courte durée utilisés — signalez cette erreur.`)
      }
      setPickerPages(list)
      setPickerFbUser(fbUserId)
      const existing = new Set(pages.map((p) => p.id))
      const preselected = new Set(list.filter((p) => existing.has(p.id)).map((p) => p.id))
      setPickerSelected(preselected.size > 0 ? preselected : new Set(list.map((p) => p.id)))
      setPickerError(null)
      setPickerOpen(true)
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setConnecting(false)
    }
  }

  const togglePicker = (id: string) => {
    setPickerSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const savePicked = async () => {
    setPickerError(null)
    if (!hasSupabase || !supabase) { setPickerError('Supabase non configuré.'); return }
    if (pickerSelected.size === 0) { setPickerError('Sélectionnez au moins une page.'); return }
    setPickerBusy(true)
    try {
      const chosen = pickerPages.filter((p) => pickerSelected.has(p.id) && p.access_token)
      const rows = chosen.map((p) => ({
        id: p.id,
        name: p.name,
        access_token: p.access_token!,
        owner_fb_user_id: pickerFbUser,
        is_active: true,
        subscribed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }))
      const { error: upErr } = await supabase.from('pages').upsert(rows, { onConflict: 'id' })
      if (upErr) throw upErr
      void Promise.allSettled(
        chosen.map((p) => subscribePage(p.id, p.access_token!).catch(() => null)),
      )
      void Promise.allSettled(
        chosen.map((p) => backfillConversations(p.id, p.access_token!).catch(() => null)),
      )
      setPickerOpen(false)
      setPickerPages([])
      setPickerSelected(new Set())
      await refresh()
    } catch (e: any) {
      setPickerError(e?.message ?? String(e))
    } finally {
      setPickerBusy(false)
    }
  }

  const onManualSubmit = async () => {
    setManualError(null)
    const pageId = manualPageId.trim()
    const token = manualToken.trim()
    if (!pageId || !token) {
      setManualError('Page ID et token requis.')
      return
    }
    if (!hasSupabase || !supabase) {
      setManualError('Supabase n\'est pas configuré.')
      return
    }
    setManualBusy(true)
    try {
      const info = await validatePageToken(pageId, token)
      const { error: upErr } = await supabase
        .from('pages')
        .upsert(
          {
            id: info.id,
            name: info.name,
            access_token: token,
            is_active: true,
            subscribed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' },
        )
      if (upErr) throw upErr
      try { await subscribePage(info.id, token) } catch { /* page may already be subscribed */ }
      void backfillConversations(info.id, token)
      setManualOpen(false)
      setManualPageId('')
      setManualToken('')
      await refresh()
    } catch (e: any) {
      setManualError(e?.message ?? String(e))
    } finally {
      setManualBusy(false)
    }
  }

  const onSyncNames = async () => {
    setError(null)
    setSyncResult(null)
    setSyncing(true)
    try {
      const r = await refreshNames()
      setSyncResult(
        `${r.pages_updated ?? 0} page(s) et ${r.customers_updated ?? 0} client(s) mis à jour` +
          (r.customers_skipped_no_token
            ? ` — ${r.customers_skipped_no_token} ignorés (page non connectée via OAuth)`
            : ''),
      )
      await refresh()
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setSyncing(false)
    }
  }

  const togglePage = async (p: DbPage) => {
    if (!p.access_token) {
      setError(`Token manquant pour ${p.name ?? p.id} — reconnectez Facebook.`)
      return
    }
    setBusyId(p.id)
    setError(null)
    try {
      if (p.is_active) {
        // Deactivating: attempt the Facebook unsubscribe, but an expired/dead
        // token (code 190) must NOT block turning the page off inside the CRM —
        // deactivating is a local intent that shouldn't depend on Graph API.
        try {
          await unsubscribePage(p.id, p.access_token)
        } catch (e: any) {
          console.warn(`Unsubscribe failed for ${p.id}, deactivating locally anyway:`, e?.message)
        }
        await supabase!.from('pages').update({ is_active: false }).eq('id', p.id)
      } else {
        // Reactivating a known page must NOT require a full reconnect. Flip the
        // flag on locally first, then try to (re)subscribe with the stored
        // token. A dead/expired token downgrades to a soft note instead of a
        // hard error — the page still reactivates.
        await supabase!
          .from('pages')
          .update({ is_active: true, subscribed_at: new Date().toISOString() })
          .eq('id', p.id)
        try {
          await subscribePage(p.id, p.access_token)
          void backfillConversations(p.id, p.access_token)
        } catch (e: any) {
          const raw = e?.message ?? String(e)
          setError(
            /190|session|expired|invalid|malformed/i.test(raw)
              ? `« ${p.name ?? p.id} » réactivée. Son token a expiré — reconnectez-la via « Connecter Facebook » pour recevoir de nouveaux messages.`
              : raw,
          )
        }
      }
      await refresh()
    } catch (e: any) {
      const raw = e?.message ?? String(e)
      const msg = /190|session|expired|invalid|malformed/i.test(raw)
        ? `${raw} — reconnectez cette page via « Connecter Facebook ».`
        : raw
      setError(msg)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('pages.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('pages.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border"
            title={sdkError ?? (sdkStatus === 'ready' ? 'Facebook JS SDK initialisé (v21.0)' : 'Initialisation du SDK Facebook…')}
            style={{
              background: sdkStatus === 'ready' ? 'var(--emerald-bg)' : sdkStatus === 'error' ? 'var(--danger-bg, #FEE2E2)' : 'var(--muted-bg, #F3F4F6)',
              color: sdkStatus === 'ready' ? 'var(--emerald-fg)' : sdkStatus === 'error' ? 'var(--danger)' : 'var(--muted-fg, #6B7280)',
              borderColor: sdkStatus === 'ready' ? 'var(--emerald-fg)' : sdkStatus === 'error' ? 'var(--danger)' : 'var(--border)',
            }}
          >
            <span
              className={sdkStatus === 'loading' ? 'animate-pulse' : ''}
              style={{
                width: 6, height: 6, borderRadius: 999,
                background: sdkStatus === 'ready' ? 'var(--emerald-fg)' : sdkStatus === 'error' ? 'var(--danger)' : '#9CA3AF',
              }}
            />
            {sdkStatus === 'ready' ? 'SDK Facebook prêt' : sdkStatus === 'error' ? 'SDK indisponible' : 'SDK en chargement…'}
          </div>
          <Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={14} strokeWidth={1.75} className={loading ? 'animate-spin' : ''} />
            Actualiser
          </Button>
          <Button variant="outline" size="sm" onClick={() => void onSyncNames()} disabled={syncing}>
            <UserCheck size={14} strokeWidth={1.75} className={syncing ? 'animate-pulse' : ''} />
            {syncing ? 'Synchronisation…' : 'Synchroniser noms'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setManualError(null); setManualOpen(true) }}
            title="Coller un Page Access Token (utile en attendant l'approbation Meta)"
          >
            <KeyRound size={14} strokeWidth={1.75} />
            Token manuel
          </Button>
          <Button
            size="sm"
            onClick={() => void onConnect()}
            disabled={connecting || sdkStatus !== 'ready'}
            title={sdkStatus !== 'ready' ? (sdkError ?? 'SDK Facebook non prêt') : undefined}
            style={{
              background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
              color: '#fff',
              border: 'none',
              opacity: sdkStatus !== 'ready' ? 0.6 : 1,
            }}
          >
            <Plus size={14} strokeWidth={1.75} />
            {connecting ? 'Connexion…' : 'Connecter Facebook'}
          </Button>
        </div>
      </div>

      {error && (
        <Card style={{ borderColor: 'var(--danger)' }}>
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle size={16} className="text-[var(--danger)] mt-0.5 shrink-0" />
            <div className="text-sm text-foreground">{error}</div>
          </CardContent>
        </Card>
      )}

      {syncResult && (
        <Card style={{ borderColor: 'var(--success)' }}>
          <CardContent className="p-4 flex items-start gap-3">
            <Check size={16} className="text-[var(--success)] mt-0.5 shrink-0" />
            <div className="text-sm text-foreground">{syncResult}</div>
          </CardContent>
        </Card>
      )}

      {pages.length === 0 && !loading && (
        <Card>
          <CardContent className="p-8 text-center">
            <div
              className="mx-auto flex items-center justify-center mb-3"
              style={{ width: 56, height: 56, borderRadius: 12, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
            >
              <Facebook size={24} strokeWidth={1.75} />
            </div>
            <p className="text-sm text-foreground font-semibold">Aucune page connectée</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
              Cliquez sur <span className="font-medium text-foreground">Connecter Facebook</span> pour
              vous authentifier et choisir les pages à suivre. Le chatbot recevra automatiquement
              les messages des pages activées.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {pages.map((p) => (
          <Card key={p.id} className="hover:border-[var(--border-strong)] transition-colors">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex items-center justify-center shrink-0"
                    style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                  >
                    <Facebook size={20} strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">
                      {p.name ?? `Page ${p.id.slice(-6)}`}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono truncate">{p.id}</div>
                  </div>
                </div>
                {p.is_active
                  ? <Badge tone="emerald" dot>Active</Badge>
                  : <Badge tone="neutral">Inactive</Badge>}
              </div>

              <div className="mt-4 pt-4 border-t border-[var(--border)] flex items-center justify-between">
                <div className="text-[11px] text-muted-foreground">
                  {p.subscribed_at
                    ? <>Abonnée le {new Date(p.subscribed_at).toLocaleDateString('fr-FR')}</>
                    : 'Pas encore abonnée'}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void togglePage(p)}
                  disabled={busyId === p.id}
                >
                  {busyId === p.id
                    ? '…'
                    : p.is_active
                      ? <><Power size={13} strokeWidth={1.75} className="mr-1" />Désactiver</>
                      : <><Check size={13} strokeWidth={1.75} className="mr-1" />Activer</>}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {pickerOpen && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !pickerBusy && setPickerOpen(false)}
        >
          <div
            className="bg-background rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            style={{ border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
              <div>
                <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <Facebook size={16} strokeWidth={1.75} />
                  Sélectionner les pages à connecter
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {pickerPages.length} page{pickerPages.length > 1 ? 's' : ''} trouvée{pickerPages.length > 1 ? 's' : ''} pour le compte Facebook connecté.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !pickerBusy && setPickerOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Fermer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 text-xs">
              <div className="text-muted-foreground">
                {pickerSelected.size} sur {pickerPages.length} sélectionnée{pickerSelected.size > 1 ? 's' : ''}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerSelected(new Set(pickerPages.map((p) => p.id)))}
                  disabled={pickerBusy}
                  className="text-[var(--brand)] hover:underline"
                >
                  Tout sélectionner
                </button>
                <span className="text-muted-foreground">·</span>
                <button
                  type="button"
                  onClick={() => setPickerSelected(new Set())}
                  disabled={pickerBusy}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Tout désélectionner
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2">
              {pickerPages.map((p) => {
                const checked = pickerSelected.has(p.id)
                const hasToken = !!p.access_token
                const hasMessaging = (p.tasks ?? []).includes('MESSAGING') || (p.tasks ?? []).includes('MANAGE')
                const alreadyConnected = pages.some((x) => x.id === p.id)
                return (
                  <label
                    key={p.id}
                    className="flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-[var(--surface-2)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePicker(p.id)}
                      disabled={!hasToken || pickerBusy}
                      className="mt-1"
                    />
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                    >
                      <Facebook size={16} strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="text-sm font-medium text-foreground truncate">{p.name}</div>
                        {alreadyConnected && <Badge tone="neutral">Déjà connectée</Badge>}
                        {!hasToken && <Badge tone="amber">Pas d'accès token</Badge>}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">{p.id}</div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        {p.category && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-muted-foreground">{p.category}</span>}
                        {hasMessaging && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--emerald-bg)', color: 'var(--emerald-fg)' }}>Messagerie</span>}
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>

            {pickerError && (
              <div className="px-5 py-2 border-t border-[var(--border)]">
                <div
                  className="text-xs px-3 py-2 rounded-md flex items-start gap-2"
                  style={{ background: 'var(--danger-bg, #FEE2E2)', color: 'var(--danger)' }}
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{pickerError}</span>
                </div>
              </div>
            )}

            <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--brand-soft)]">
              <p className="text-[11px] text-muted-foreground">
                Vous pouvez vous déconnecter et reconnecter avec un autre compte Facebook pour ajouter d'autres pages.
              </p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setPickerOpen(false)} disabled={pickerBusy}>
                  Annuler
                </Button>
                <Button
                  size="sm"
                  onClick={() => void savePicked()}
                  disabled={pickerBusy || pickerSelected.size === 0}
                  style={{
                    background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
                    color: '#fff',
                    border: 'none',
                  }}
                >
                  {pickerBusy ? 'Connexion…' : `Connecter ${pickerSelected.size > 0 ? pickerSelected.size : ''} page${pickerSelected.size > 1 ? 's' : ''}`}
                </Button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {manualOpen && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !manualBusy && setManualOpen(false)}
        >
          <div
            className="bg-background rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden"
            style={{ border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
              <div>
                <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <KeyRound size={16} strokeWidth={1.75} />
                  Connecter avec un Page Access Token
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Utile en attendant l'approbation Meta (Advanced Access). Le token est stocké chiffré dans Supabase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !manualBusy && setManualOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Fermer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1.5">Page ID</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={manualPageId}
                  onChange={(e) => setManualPageId(e.target.value)}
                  placeholder="101234567890123"
                  disabled={manualBusy}
                  className="w-full text-sm font-mono px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Visible dans Facebook → page → À propos → ID de la page.
                </p>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1.5">Page Access Token (long-lived)</label>
                <textarea
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="EAABwzLix..."
                  disabled={manualBusy}
                  rows={3}
                  className="w-full text-xs font-mono px-3 py-2 rounded-md border border-[var(--border)] bg-background focus:outline-none focus:ring-2 focus:ring-[var(--brand)] resize-none"
                />
                <a
                  href="https://developers.facebook.com/tools/explorer/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--brand)] hover:underline mt-1"
                >
                  Générer un token via Graph API Explorer
                  <ExternalLink size={11} strokeWidth={1.75} />
                </a>
              </div>

              {manualError && (
                <div
                  className="text-xs px-3 py-2 rounded-md flex items-start gap-2"
                  style={{ background: 'var(--danger-bg, #FEE2E2)', color: 'var(--danger)' }}
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">Comment obtenir un long-lived Page Access Token</summary>
                <ol className="mt-2 space-y-1 pl-4 list-decimal">
                  <li>Ouvrir Graph API Explorer (lien ci-dessus)</li>
                  <li>Sélectionner votre app, puis "Get User Access Token" avec scopes <code className="text-foreground">pages_show_list, pages_manage_metadata, pages_messaging</code></li>
                  <li>Cliquer "Generate Access Token" → autoriser</li>
                  <li>Dans le menu déroulant, choisir le token de la page voulue</li>
                  <li>Aller dans Access Token Debugger pour échanger en long-lived (60 jours)</li>
                </ol>
              </details>
            </div>

            <div className="shrink-0 px-5 py-3 border-t border-[var(--border)] flex items-center justify-end gap-2 bg-[var(--brand-soft)]">
              <Button variant="ghost" size="sm" onClick={() => setManualOpen(false)} disabled={manualBusy}>
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={() => void onManualSubmit()}
                disabled={manualBusy || !manualPageId.trim() || !manualToken.trim()}
                style={{
                  background: 'linear-gradient(135deg, #1A4080 0%, #0E2D5F 100%)',
                  color: '#fff',
                  border: 'none',
                }}
              >
                {manualBusy ? 'Validation…' : 'Connecter la page'}
              </Button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
