import { useEffect, useRef, useState } from 'react'
import { X, Save, Trash2, ImageIcon, Loader2, Upload } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase, hasSupabase } from '@/lib/supabase'
import type { Product } from '@/types'

interface Props {
  product: Product | null   // null → create mode
  onClose: () => void
  onSaved: () => void       // triggers refresh
}

interface FormState {
  ref_code: string
  name: string
  category: string
  price: string
  original_price: string
  image_url: string
  description: string
  in_stock: boolean
}

const EMPTY: FormState = {
  ref_code: '', name: '', category: '', price: '', original_price: '',
  image_url: '', description: '', in_stock: true,
}

export function ProductForm({ product, onClose, onSaved }: Props) {
  const isEdit = !!product
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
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

  useEffect(() => {
    if (product) {
      setForm({
        ref_code: product.sku ?? '',
        name: product.name ?? '',
        category: product.category ?? '',
        price: String(product.price ?? ''),
        original_price: product.originalPrice != null ? String(product.originalPrice) : '',
        image_url: product.image ?? '',
        description: product.description ?? '',
        in_stock: product.inStock,
      })
    } else {
      setForm(EMPTY)
    }
  }, [product])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((p) => ({ ...p, [key]: value }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.price.trim()) {
      setError('Nom et prix sont requis.')
      return
    }
    if (!hasSupabase) {
      setError('Supabase non configuré — ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.')
      return
    }
    setSaving(true)
    setError(null)

    const payload: Record<string, any> = {
      ref_code:       form.ref_code.trim() || null,
      name:           form.name.trim(),
      category:       form.category.trim() || null,
      price:          parseFloat(form.price) || 0,
      original_price: form.original_price ? parseFloat(form.original_price) : null,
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
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 fade-up"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>{isEdit ? 'Modifier le produit' : 'Nouveau produit'}</CardTitle>
              <CardDescription>
                {isEdit
                  ? 'Le code de référence sera utilisé par le bot pour identifier ce produit.'
                  : 'Renseignez le code de référence pour que le bot reconnaisse ce produit.'}
              </CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} type="button">
              <X size={16} strokeWidth={1.75} />
            </Button>
          </div>
        </CardHeader>

        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            {/* Image: file upload or URL */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Image du produit</label>
              <div className="flex items-start gap-3">
                <div
                  className="shrink-0 rounded-lg border border-[var(--border)] flex items-center justify-center overflow-hidden"
                  style={{ width: 88, height: 88, background: 'var(--surface-2)' }}
                >
                  {uploading ? (
                    <Loader2 size={20} className="animate-spin text-muted-foreground" />
                  ) : form.image_url ? (
                    <img
                      src={form.image_url}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  ) : (
                    <ImageIcon size={20} className="text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={onPickFile}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full justify-center"
                  >
                    <Upload size={14} strokeWidth={1.75} />
                    {uploading ? 'Lecture…' : 'Importer depuis le PC'}
                  </Button>
                  <Input
                    value={form.image_url.startsWith('data:') ? '' : form.image_url}
                    onChange={(e) => update('image_url', e.target.value)}
                    placeholder="…ou collez une URL d'image"
                    className="font-mono text-xs"
                  />
                  {form.image_url.startsWith('data:') && (
                    <p className="text-[11px] text-muted-foreground">Image importée depuis votre PC.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Name */}
            <Field label="Nom du produit *">
              <Input
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Ex : Airpods Pro 2 ANC"
                required
              />
            </Field>

            {/* Ref code */}
            <Field
              label="Code de référence (SKU)"
              hint="Le bot utilise ce code pour identifier le produit dans les conversations."
            >
              <Input
                value={form.ref_code}
                onChange={(e) => update('ref_code', e.target.value.toUpperCase())}
                placeholder="Ex : APRO2"
                className="font-mono uppercase"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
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
            </div>

            <Field label="Catégorie">
              <Input
                value={form.category}
                onChange={(e) => update('category', e.target.value)}
                placeholder="Ex : Earphones"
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

            <label className="flex items-center justify-between rounded-lg border border-[var(--border)] px-4 py-3 cursor-pointer">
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

            {error && (
              <div className="rounded-md border border-[var(--rose-bg)] bg-[var(--rose-bg)] px-3 py-2 text-xs text-[var(--rose-fg)]">
                {error}
              </div>
            )}
          </CardContent>

          <div className="px-6 py-4 border-t border-[var(--border)] flex items-center justify-between gap-2">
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
