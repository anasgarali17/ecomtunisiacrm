import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Search, Package, TrendingUp, Tag, Plus, Pencil, ImageIcon, Facebook, ChevronDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, formatDT } from '@/lib/utils'
import { useData } from '@/context/data-context'
import { ProductForm } from '@/features/inventory/product-form'
import { KpiCard } from '@/components/ui/kpi-card'
import type { Product } from '@/types'

const FALLBACK_IMAGES: Record<string, string> = {
  AP3:    'https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?w=400&q=80',
  AP4:    'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=400&q=80',
  APRO2:  'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=400&q=80',
  APV2:   'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&q=80',
  APBLK:  'https://images.unsplash.com/photo-1598331668826-20cecc596b86?w=400&q=80',
  M10:    'https://images.unsplash.com/photo-1487215078519-e21cc028cb29?w=400&q=80',
  A9PRO:  'https://images.unsplash.com/photo-1588423771073-b8903fbb85b5?w=400&q=80',
  SWY68:  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80',
  SWKID:  'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?w=400&q=80',
  W26:    'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400&q=80',
  SUPP:   'https://images.unsplash.com/photo-1611174743420-3d7df880ce32?w=400&q=80',
  K009:   'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
  GA03:   'https://images.unsplash.com/photo-1585338447937-7082f8fc763d?w=400&q=80',
  GSL4K:  'https://images.unsplash.com/photo-1580327344181-c1163234e5a0?w=400&q=80',
  CAM360: 'https://images.unsplash.com/photo-1545239351-1141bd82e8a6?w=400&q=80',
  H2O:    'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=400&q=80',
}

const CATEGORY_FALLBACK: Record<string, string> = {
  Earphones:    'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=400&q=80',
  Smartwatches: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400&q=80',
  Accessories:  'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
  Gaming:       'https://images.unsplash.com/photo-1580327344181-c1163234e5a0?w=400&q=80',
  'Smart Home': 'https://images.unsplash.com/photo-1558002038-1055907df827?w=400&q=80',
}

const CATEGORY_COLOR: Record<string, { solid: string; tint: string; text: string; border: string }> = {
  all:          { solid: '#6366F1', tint: '#EEF2FF', text: '#4338CA', border: '#C7D2FE' },
  Earphones:    { solid: '#EC4899', tint: '#FDF2F8', text: '#BE185D', border: '#FBCFE8' },
  Smartwatches: { solid: '#0EA5E9', tint: '#F0F9FF', text: '#0369A1', border: '#BAE6FD' },
  Accessories:  { solid: '#F59E0B', tint: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
  Gaming:       { solid: '#8B5CF6', tint: '#F5F3FF', text: '#6D28D9', border: '#DDD6FE' },
  'Smart Home': { solid: '#10B981', tint: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
}
const DEFAULT_CAT_COLOR = { solid: '#64748B', tint: '#F1F5F9', text: '#334155', border: '#CBD5E1' }

const isValidImageUrl = (s: string | null | undefined): s is string =>
  typeof s === 'string' && /^(https?:|data:image\/|blob:|\/)/.test(s)

export default function InventoryPage() {
  const { t } = useI18n()
  const { products, pages: connectedPages, refresh } = useData()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<'all' | string>('all')
  const [pageFilter, setPageFilter] = useState<string | 'all'>('all')
  const [editing, setEditing] = useState<Product | null>(null)
  const [creating, setCreating] = useState(false)

  const pageOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of connectedPages) map.set(p.id, p.name)
    for (const p of products) {
      if (p.pageId && !map.has(p.pageId)) map.set(p.pageId, `Page ${p.pageId.slice(-6)}`)
    }
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [connectedPages, products])

  const scopedProducts = useMemo(
    () => (pageFilter === 'all' ? products : products.filter((p) => p.pageId === pageFilter)),
    [products, pageFilter],
  )

  const categories = useMemo(
    () => Array.from(new Set(scopedProducts.map((p) => p.category))),
    [scopedProducts],
  )
  const filtered = useMemo(() => {
    return scopedProducts.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false
      if (!query.trim()) return true
      const q = query.toLowerCase()
      return `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)
    })
  }, [query, cat, scopedProducts])

  const inStock = scopedProducts.filter((p) => p.inStock).length
  const avgPrice = scopedProducts.reduce((s, p) => s + p.price, 0) / Math.max(scopedProducts.length, 1)
  const selectedPageName = pageFilter === 'all'
    ? 'Toutes les pages'
    : pageOptions.find((p) => p.id === pageFilter)?.name ?? 'Page inconnue'

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('inventory.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('inventory.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative min-w-[240px]">
            <Facebook
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--blue-fg)] pointer-events-none"
              size={14}
              strokeWidth={1.75}
            />
            <select
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value as string | 'all')}
              className="appearance-none w-full h-9 pl-9 pr-9 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-sm font-medium text-foreground hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] focus:ring-offset-0 truncate"
              title={selectedPageName}
            >
              <option value="all">Toutes les pages{pageOptions.length ? ` (${pageOptions.length})` : ''}</option>
              {pageOptions.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <ChevronDown
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              size={14}
              strokeWidth={1.75}
            />
          </div>
          <Button variant="default" size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} strokeWidth={1.75} />
            Nouveau produit
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={Package}    label="Produits"   value={scopedProducts.length} />
        <KpiCard tone="emerald" icon={Tag}        label="En stock"   value={inStock} />
        <KpiCard tone="amber"   icon={TrendingUp} label="Prix moyen" value={formatDT(avgPrice)} />
        <KpiCard tone="purple"  icon={Tag}        label="Catégories" value={categories.length} />
      </div>

      <Card>
        <CardContent className="p-4 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} strokeWidth={1.75} />
            <Input
              placeholder="Rechercher SKU, nom, catégorie…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', ...categories] as string[]).map((c) => {
              const col = CATEGORY_COLOR[c] || DEFAULT_CAT_COLOR
              const active = cat === c
              return (
                <button
                  key={c}
                  onClick={() => setCat(c as 'all' | string)}
                  onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = col.border }}
                  onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = col.tint }}
                  className="h-8 px-3 rounded-md text-xs font-semibold transition-colors"
                  style={
                    active
                      ? { background: col.solid, color: '#FFFFFF', border: `1px solid ${col.solid}`, boxShadow: `0 1px 2px ${col.solid}40` }
                      : { background: col.tint, color: col.text, border: `1px solid ${col.border}` }
                  }
                >
                  {c === 'all' ? 'Toutes' : c}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Aucun produit.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const discount = p.originalPrice && p.originalPrice > p.price
              ? Math.round((1 - p.price / p.originalPrice) * 100)
              : 0
            const imgSrc =
              (isValidImageUrl(p.image) ? p.image : null)
              || FALLBACK_IMAGES[p.sku]
              || CATEGORY_FALLBACK[p.category]
              || null
            return (
              <Card
                key={p.id}
                onClick={() => setEditing(p)}
                className="overflow-hidden hover:border-[var(--border-strong)] transition-colors cursor-pointer group"
              >
                <div className="aspect-square bg-[var(--surface-2)] relative">
                  {imgSrc ? (
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundImage: `url(${imgSrc})`,
                        backgroundSize: 'cover', backgroundPosition: 'center',
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                      <ImageIcon size={24} strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
                    <Badge tone={p.inStock ? 'emerald' : 'rose'} dot>
                      {p.inStock ? 'En stock' : 'Rupture'}
                    </Badge>
                    {p.stockQty != null && (
                      <Badge tone={p.stockQty <= 0 ? 'rose' : p.stockQty <= (p.lowStockThreshold ?? 3) ? 'amber' : 'neutral'}>
                        {p.stockQty} unité{p.stockQty > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                  {discount > 0 && (
                    <div className="absolute top-2.5 right-2.5">
                      <Badge tone="rose">−{discount}%</Badge>
                    </div>
                  )}
                  <div
                    className="absolute bottom-2.5 right-2.5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(0,0,0,0.6)', color: '#fff' }}
                  >
                    <Pencil size={14} strokeWidth={1.75} />
                  </div>
                </div>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground font-mono">{p.sku}</div>
                  <div className="text-sm font-semibold text-foreground mt-1 truncate">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{p.category}</div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-base font-semibold text-foreground tabular">{formatDT(p.price)}</span>
                    {p.originalPrice && p.originalPrice > p.price && (
                      <span className="text-xs text-muted-foreground line-through tabular">{formatDT(p.originalPrice)}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {(creating || editing) && (
        <ProductForm
          product={editing}
          pages={pageOptions}
          defaultPageId={pageFilter === 'all' ? null : pageFilter}
          onClose={() => { setCreating(false); setEditing(null) }}
          onSaved={refresh}
        />
      )}
    </div>
  )
}

