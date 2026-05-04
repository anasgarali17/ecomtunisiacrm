import { useMemo, useState } from 'react'
import { useI18n } from '@/context/i18n-context'
import { Search, Package, TrendingUp, Tag, Plus, Pencil, ImageIcon } from 'lucide-react'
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
  SWY68:  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80',
  GSL4K:  'https://images.unsplash.com/photo-1591105327764-4c3ba1c8c1a3?w=400&q=80',
  CAM360: 'https://images.unsplash.com/photo-1558002038-1055907df827?w=400&q=80',
}

export default function InventoryPage() {
  const { t } = useI18n()
  const { products, refresh } = useData()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<'all' | string>('all')
  const [editing, setEditing] = useState<Product | null>(null)
  const [creating, setCreating] = useState(false)

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  )
  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false
      if (!query.trim()) return true
      const q = query.toLowerCase()
      return `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)
    })
  }, [query, cat, products])

  const inStock = products.filter((p) => p.inStock).length
  const avgPrice = products.reduce((s, p) => s + p.price, 0) / Math.max(products.length, 1)

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('inventory.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('inventory.subtitle')}</p>
        </div>
        <Button variant="default" size="sm" onClick={() => setCreating(true)}>
          <Plus size={14} strokeWidth={1.75} />
          Nouveau produit
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard tone="blue"    icon={Package}    label="Produits"   value={products.length} />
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
            <button
              onClick={() => setCat('all')}
              className={cn(
                'h-8 px-3 rounded-md text-xs font-medium transition-colors',
                cat === 'all'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
              )}
            >
              Toutes
            </button>
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={cn(
                  'h-8 px-3 rounded-md text-xs font-medium transition-colors',
                  cat === c
                    ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-[var(--surface-2)]',
                )}
              >
                {c}
              </button>
            ))}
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
            const imgSrc = p.image || FALLBACK_IMAGES[p.sku] || null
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
                  <div className="absolute top-2.5 left-2.5">
                    <Badge tone={p.inStock ? 'emerald' : 'rose'} dot>
                      {p.inStock ? 'En stock' : 'Rupture'}
                    </Badge>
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
          onClose={() => { setCreating(false); setEditing(null) }}
          onSaved={refresh}
        />
      )}
    </div>
  )
}

