import { useEffect, useRef, useState } from 'react'
import { X, Save, Trash2, ImageIcon, Loader2, Upload, Facebook, ChevronDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase, hasSupabase } from '@/lib/supabase'
import type { Product } from '@/types'

interface PageOption { id: string; name: string }

interface Props {
  product: Product | null   // null → create mode
  pages: PageOption[]
  defaultPageId: string | null
  onClose: () => void
  onSaved: () => void       // triggers refresh
}

interface FormState {
  page_id: string
  ref_code: string
  name: string
  category: string
  brand: string
  price: string
  original_price: string
  cost_price: string
  stock_qty: string
  image_url: string
  description: string
  in_stock: boolean
}

const EMPTY: FormState = {
  page_id: '', ref_code: '', name: '', category: '', brand: '', price: '', original_price: '',
  cost_price: '', stock_qty: '', image_url: '', description: '', in_stock: true,
}

export function ProductForm({ product, pages, defaultPageId, onClose, onSaved }: Props) {
  const isEdit = !!product
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function readFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setError('Veuillez choisir un fichier image.')
      return
    }
    const MAX_BYTES = 2 * 1024 * 1024
    if (file.size > MAX_BYTES) {
      setError('Image trop grande (max 2 Mo). Choisissez une image plus petite.')
      return
    }
    setError(null)
    setUploading(true)
    const reader = new FileReader()
    reader.onload = () => {
      update('image_url', String(reader.result))
      setUploading(false)
    }
    reader.onerror = () => {
      setError('Échec de la lecture du fichier.')
      setUploading(false)
    }
    reader.readAsDataURL(file)
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Reset input so re-picking the same file fires onChange again.
    e.target.value = ''
    if (!file) return
    readFile(file)
  }

  function onDropFile(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    e.stopPropagation()
    const file = e.dataTransfer.files?.[0]
    if (file) readFile(file)
  }

  // Re-init only when the *identity* of the edited product changes, not on every
  // poll refresh that hands us a new object reference for the same row.
  // Otherwise the user's in-progress edits (e.g. a freshly picked image) get wiped.
  const productId = product?.id ?? null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (product) {
      setForm({
        page_id: product.pageId ?? '',
        ref_code: product.sku ?? '',
        name: product.name ?? '',
        category: product.category ?? '',
        brand: product.brand ?? '',
        price: String(product.price ?? ''),
        original_price: product.originalPrice != null ? String(product.originalPrice) : '',
        cost_price: product.costPrice != null ? String(product.costPrice) : '',
        stock_qty: product.stockQty != null ? String(product.stockQty) : '',
        image_url: product.image ?? '',
        description: product.description ?? '',
        in_stock: product.inStock,
      })
    } else {
      const initialPage = defaultPageId ?? (pages.length === 1 ? pages[0].id : '')
      setForm({ ...EMPTY, page_id: initialPage })
    }
  }, [productId])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((p) => ({ ...p, [key]: value }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.price.trim()) {
      setError('Nom et prix sont requis.')
      return
    }
    if (!form.page_id) {
      setError('Sélectionnez une page Facebook pour ce produit.')
      return
    }
    if (!hasSupabase) {
      setError('Supabase non configuré — ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.')
      return
    }
    setSaving(true)
    setError(null)

    const payload: Record<string, any> = {
      page_id:        form.page_id,
      ref_code:       form.ref_code.trim() || null,
      name:           form.name.trim(),
      category:       form.category.trim() || null,
      brand:          form.brand.trim() || null,
      price:          parseFloat(form.price) || 0,
      original_price: form.original_price ? parseFloat(form.original_price) : null,
      cost_price:     form.cost_price ? parseFloat(form.cost_price) : null,
      stock_qty:      form.stock_qty.trim() ? (parseInt(form.stock_qty, 10) || 0) : null,
      image_url:      form.image_url.trim() || null,
      description:    form.description.trim() || null,
      in_stock:       form.in_stock,
    }

    try {
      const { error } = isEdit
        ? await supabase!.from('products').update(payload).eq('id', product!.id)
        : await supabase!.from('products').insert(payload)
      if (error) throw error
      onSaved()
      onClose()
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit || !hasSupabase) return
    if (!confirm(`Supprimer le produit « ${product!.name} » ?`)) return
    setDeleting(true)
    setError(null)
    try {
      const { error } = await supabase!.from('products').delete().eq('id', product!.id)
      if (error) throw error
      onSaved()
      onClose()
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 pt-6 sm:pt-10 fade-up"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-surface px-6 py-4 border-b border-[var(--border)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-foreground">
              {isEdit ? 'Modifier le produit' : 'Nouveau produit'}
            </div>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              {isEdit && form.page_id ? (
                <span
                  className="inline-flex items-center gap-1.5 h-6 px-2 rounded-full text-[11px] font-medium"
                  style={{ background: 'var(--blue-bg)', color: 'var(--blue-fg)' }}
                  title="La page ne peut pas être changée après création."
                >
                  <Facebook size={11} strokeWidth={2} />
                  {pages.find((p) => p.id === form.page_id)?.name ?? 'Page inconnue'}
                </span>
              ) : pages.length === 0 ? (
                <span className="text-[11px] text-muted-foreground">
                  Aucune page connectée — ouvrez « Pages » d'abord.
                </span>
              ) : (
                <div className="relative">
                  <Facebook
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--blue-fg)] pointer-events-none"
                    size={12}
                    strokeWidth={2}
                  />
                  <select
                    value={form.page_id}
                    onChange={(e) => update('page_id', e.target.value)}
                    required
                    className="appearance-none h-7 pl-7 pr-7 rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[11px] font-medium text-foreground hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  >
                    <option value="" disabled>— Choisir une page —</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <ChevronDown
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                    size={11}
                    strokeWidth={2}
                  />
                </div>
              )}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} type="button" className="shrink-0">
            <X size={16} strokeWidth={1.75} />
          </Button>
        </div>

        <form onSubmit={handleSave}>
          <div>
            {/* Hero image */}
            <div className="px-6 pt-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onPickFile}
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
                onDrop={onDropFile}
                className="group relative w-full overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-2)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] cursor-pointer"
                style={{ aspectRatio: '16 / 9' }}
                role="button"
                tabIndex={0}
              >
                {uploading ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Loader2 size={22} className="animate-spin" />
                    <span className="text-xs">Lecture du fichier…</span>
                  </div>
                ) : form.image_url ? (
                  <img
                    src={form.image_url}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground pointer-events-none">
                    <div
                      className="flex items-center justify-center"
                      style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--surface)' }}
                    >
                      <ImageIcon size={18} strokeWidth={1.75} />
                    </div>
                    <div className="text-xs font-medium text-foreground">Glisser-déposer ou cliquer pour importer</div>
                    <div className="text-[11px]">PNG, JPG · max 2 Mo</div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="justify-center"
                >
                  <Upload size={14} strokeWidth={1.75} />
                  {form.image_url ? "Remplacer l'image" : 'Importer depuis le PC'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => update('image_url', '')}
                  disabled={uploading || !form.image_url}
                  className="justify-center text-[var(--danger)] hover:bg-[var(--rose-bg)] disabled:opacity-40"
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                  Retirer
                </Button>
              </div>
              <Input
                value={form.image_url.startsWith('data:') ? '' : form.image_url}
                onChange={(e) => update('image_url', e.target.value)}
                placeholder="…ou collez une URL d'image"
                className="font-mono text-xs mt-2"
              />
            </div>

            {/* Identification */}
            <div className="px-6 pt-5">
              <SectionTitle>Identification</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-3">
                <Field label="Nom du produit *">
                  <Input
                    value={form.name}
                    onChange={(e) => update('name', e.target.value)}
                    placeholder="Ex : Airpods Pro 2 ANC"
                    required
                  />
                </Field>
                <Field label="Code (SKU)" hint="Identifiant utilisé par le bot.">
                  <Input
                    value={form.ref_code}
                    onChange={(e) => update('ref_code', e.target.value.toUpperCase())}
                    placeholder="APRO2"
                    className="font-mono uppercase"
                  />
                </Field>
              </div>
            </div>

            {/* Pricing */}
            <div className="px-6 pt-5">
              <SectionTitle>Tarification</SectionTitle>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <Field label="Prix (DT) *">
                  <Input
                    type="number" step="0.01" min="0"
                    value={form.price}
                    onChange={(e) => update('price', e.target.value)}
                    placeholder="25.00"
                    required
                  />
                </Field>
                <Field label="Prix barré (DT)">
                  <Input
                    type="number" step="0.01" min="0"
                    value={form.original_price}
                    onChange={(e) => update('original_price', e.target.value)}
                    placeholder="39.00"
                  />
                </Field>
                <Field label="Coût d'achat (DT)" hint="Pour calculer la marge.">
                  <Input
                    type="number" step="0.01" min="0"
                    value={form.cost_price}
                    onChange={(e) => update('cost_price', e.target.value)}
                    placeholder="12.00"
                  />
                </Field>
              </div>
            </div>

            {/* Détails */}
            <div className="px-6 pt-5 pb-5">
              <SectionTitle>Détails</SectionTitle>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Catégorie">
                    <Input
                      value={form.category}
                      onChange={(e) => update('category', e.target.value)}
                      placeholder="Ex : Earphones"
                    />
                  </Field>
                  <Field label="Marque">
                    <Input
                      value={form.brand}
                      onChange={(e) => update('brand', e.target.value)}
                      placeholder="Ex : ECHOTECH"
                    />
                  </Field>
                </div>
                <Field label="Quantité en stock" hint="Vide = non suivi (seul le bouton En stock compte).">
                  <Input
                    type="number" step="1" min="0"
                    value={form.stock_qty}
                    onChange={(e) => update('stock_qty', e.target.value)}
                    placeholder="Ex : 25"
                  />
                </Field>
                <Field label="Description">
                  <textarea
                    value={form.description}
                    onChange={(e) => update('description', e.target.value)}
                    placeholder="Détails que le bot peut transmettre au client…"
                    rows={3}
                    className="w-full rounded-lg border border-[var(--border)] bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand resize-none"
                  />
                </Field>
                <label className="flex items-center justify-between rounded-lg border border-[var(--border)] px-4 py-3 cursor-pointer hover:border-[var(--border-strong)] transition-colors">
                  <div>
                    <div className="text-sm font-medium text-foreground">Disponible en stock</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Le bot proposera ce produit aux clients.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.in_stock}
                    onChange={(e) => update('in_stock', e.target.checked)}
                    className="sr-only"
                  />
                  <div
                    className="relative shrink-0"
                    style={{
                      width: 36, height: 20, borderRadius: 999,
                      background: form.in_stock ? 'var(--brand)' : 'var(--surface-2)',
                      transition: 'background 0.15s',
                    }}
                  >
                    <span
                      className="absolute top-0.5 bg-white"
                      style={{
                        width: 16, height: 16, borderRadius: 999,
                        left: form.in_stock ? 18 : 2,
                        transition: 'left 0.15s',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                      }}
                    />
                  </div>
                </label>
              </div>
            </div>

            {error && (
              <div className="mx-6 mb-4 rounded-md border border-[var(--rose-bg)] bg-[var(--rose-bg)] px-3 py-2 text-xs text-[var(--rose-fg)]">
                {error}
              </div>
            )}
          </div>

          <div className="sticky bottom-0 z-10 bg-surface px-6 py-4 border-t border-[var(--border)] flex items-center justify-between gap-2">
            {isEdit ? (
              <Button
                type="button" variant="ghost" size="sm"
                onClick={handleDelete}
                disabled={deleting || saving}
                className="text-[var(--danger)] hover:bg-[var(--rose-bg)]"
              >
                <Trash2 size={14} />
                {deleting ? 'Suppression…' : 'Supprimer'}
              </Button>
            ) : <span />}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Annuler
              </Button>
              <Button type="submit" size="sm" disabled={saving || deleting}>
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer'}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
      {children}
    </div>
  )
}
