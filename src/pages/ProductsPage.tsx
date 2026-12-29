import { useCallback, useEffect, useMemo, useState } from 'react'
import { FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { CategoriesModal } from '@/components/products/CategoriesModal'
import { ProductFormModal } from '@/components/products/ProductFormModal'
import { Button } from '@/components/ui/Button'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import { listCategories } from '@/services/categoryService'
import {
  createProduct,
  deleteProduct,
  listProducts,
  setProductOutOfStock,
  updateProduct,
} from '@/services/productService'
import type { Category, Product, ProductInsert } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { formatLyd, parseLydInput } from '@/utils/money'

export function ProductsPage() {
  const { t, locale } = useLanguage()
  const { push } = useToast()
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'offer' | 'featured'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})
  const [priceSaving, setPriceSaving] = useState<string | null>(null)
  const [flagSaving, setFlagSaving] = useState<string | null>(null)

  const applyProductRows = useCallback((rows: Product[]) => {
    setProducts(rows)
    const drafts: Record<string, string> = {}
    for (const row of rows) drafts[row.id] = String(row.price)
    setPriceDrafts(drafts)
  }, [])

  const refetchProducts = useCallback(async () => {
    applyProductRows(await listProducts())
  }, [applyProductRows])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [rows, cats] = await Promise.all([listProducts(), listCategories()])
      applyProductRows(rows)
      setCategories(cats)
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [applyProductRows, t])

  const refreshCategories = useCallback(async () => {
    try {
      setCategories(await listCategories())
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    }
  }, [push, t])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (filter === 'offer' && !p.is_offer) return false
      if (filter === 'featured' && !p.is_featured) return false
      if (!q) return true
      return (
        p.name_ar.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category_ar.toLowerCase().includes(q) ||
        p.category_en.toLowerCase().includes(q)
      )
    })
  }, [products, query, filter])

  const handleSave = useCallback(
    async (payload: ProductInsert, id?: string) => {
      try {
        if (id) await updateProduct(id, payload)
        else await createProduct(payload)
        push(t('products.saved'), 'success')
        await refetchProducts()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        throw err
      }
    },
    [push, refetchProducts, t],
  )

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await deleteProduct(pendingDelete.id)
      push(t('products.deleted'), 'success')
      setPendingDelete(null)
      await refetchProducts()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setDeleting(false)
    }
  }, [pendingDelete, push, refetchProducts, t])

  const saveQuickPrice = useCallback(
    async (product: Product) => {
      const parsed = parseLydInput(priceDrafts[product.id] ?? '')
      if (parsed === null) {
        push(t('products.invalidPrice'), 'error')
        return
      }
      if (parsed === product.price) return
      setPriceSaving(product.id)
      try {
        await updateProduct(product.id, { price: parsed })
        push(t('products.priceUpdated'), 'success')
        await refetchProducts()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setPriceSaving(null)
      }
    },
    [priceDrafts, push, refetchProducts, t],
  )

  const toggleFlag = useCallback(
    async (product: Product, key: 'is_featured' | 'is_offer' | 'is_active') => {
      const token = `${product.id}:${key}`
      setFlagSaving(token)
      try {
        await updateProduct(product.id, { [key]: !product[key] })
        push(t('products.saved'), 'success')
        await refetchProducts()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await refetchProducts()
      } finally {
        setFlagSaving(null)
      }
    },
    [push, refetchProducts, t],
  )

  const toggleOutOfStock = useCallback(
    async (product: Product) => {
      if (flagSaving) return
      const next = !product.is_out_of_stock
      const token = `${product.id}:is_out_of_stock`
      setFlagSaving(token)
      try {
        await setProductOutOfStock(product.id, next)
        push(t('products.outOfStockSaved'), 'success')
        await refetchProducts()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await refetchProducts()
      } finally {
        setFlagSaving(null)
      }
    },
    [flagSaving, push, refetchProducts, t],
  )

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-4 overflow-x-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="field-input ps-10"
            placeholder={t('common.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
            <FolderTree className="size-4" />
            {t('categories.manage')}
          </Button>
          <Button
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
          >
            <Plus className="size-4" />
            {t('products.new')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'الكل'],
            ['featured', t('products.featured')],
            ['offer', t('products.offer')],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-10 rounded-md px-3 text-sm font-bold transition duration-200 ${
              filter === key
                ? 'bg-brand text-canvas'
                : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-surface-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyBlock
          title={t('products.empty')}
          description={t('products.emptyHint')}
          action={{
            label: t('products.new'),
            onClick: () => {
              setEditing(null)
              setModalOpen(true)
            },
          }}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((product) => {
            const title = product.name_ar || product.name_en
            return (
              <article key={product.id} className="panel overflow-hidden">
                <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg bg-surface-muted sm:h-24 sm:w-24">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={title}
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-xs font-bold text-muted">
                        —
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold text-ink">
                          {title}
                        </h3>
                        <p className="mt-1 text-xs font-semibold text-muted">
                          {product.sku || '—'} ·{' '}
                          {product.category_ar || product.category_en || '—'}
                        </p>
                        <p
                          className={`mt-1 text-xs font-bold ${
                            product.is_out_of_stock ? 'text-warning' : 'text-success'
                          }`}
                        >
                          {product.is_out_of_stock
                            ? 'غير متوفر / نفذت الكمية'
                            : 'موجود'}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          className="min-h-10 px-2"
                          onClick={() => {
                            setEditing(product)
                            setModalOpen(true)
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="min-h-10 px-2 text-danger"
                          onClick={() => setPendingDelete(product)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-2">
                      <label className="flex min-w-[8rem] flex-1 flex-col gap-1">
                        <span className="text-xs font-bold text-muted">
                          {t('products.priceQuick')}
                        </span>
                        <input
                          className="field-input tabular-nums"
                          inputMode="decimal"
                          value={priceDrafts[product.id] ?? ''}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <Button
                        variant="secondary"
                        loading={priceSaving === product.id}
                        onClick={() => void saveQuickPrice(product)}
                      >
                        {t('products.savePrice')}
                      </Button>
                      <div className="ms-auto text-end">
                        <p className="text-sm font-extrabold tabular-nums text-brand-dark">
                          {formatLyd(product.price, locale)}
                        </p>
                        {product.old_price != null ? (
                          <p className="text-xs tabular-nums text-muted line-through">
                            {formatLyd(product.old_price, locale)}
                          </p>
                        ) : null}
                        {product.discount_percent > 0 ||
                        product.discount_amount > 0 ? (
                          <p className="text-xs font-bold text-success">
                            {product.discount_percent > 0
                              ? `${product.discount_percent}%`
                              : ''}
                            {product.discount_percent > 0 &&
                            product.discount_amount > 0
                              ? ' · '
                              : ''}
                            {product.discount_amount > 0
                              ? formatLyd(product.discount_amount, locale)
                              : ''}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['is_featured', t('products.featured')],
                          ['is_offer', t('products.offer')],
                          ['is_active', t('common.active')],
                        ] as const
                      ).map(([key, label]) => {
                        const active = product[key]
                        const busy = flagSaving === `${product.id}:${key}`
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleFlag(product, key)}
                            className={`min-h-9 rounded-md px-2.5 text-xs font-bold transition duration-200 disabled:opacity-60 ${
                              active
                                ? 'bg-brand text-canvas'
                                : 'border border-border-subtle bg-canvas text-ink-soft'
                            }`}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={product.is_out_of_stock}
                      disabled={
                        flagSaving === `${product.id}:is_out_of_stock` ||
                        Boolean(flagSaving)
                      }
                      onClick={() => void toggleOutOfStock(product)}
                      className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-md border px-3 text-sm font-bold transition duration-200 disabled:opacity-60 ${
                        product.is_out_of_stock
                          ? 'border-warning/40 bg-warning/10 text-warning'
                          : 'border-border-subtle bg-canvas text-ink'
                      }`}
                    >
                      <span>نفذت الكمية</span>
                      <span className="text-xs">
                        {product.is_out_of_stock
                          ? 'غير متوفر / نفذت الكمية'
                          : 'موجود'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ProductFormModal
        open={modalOpen}
        product={editing}
        categories={categories}
        onManageCategories={() => setCategoriesOpen(true)}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onSave={handleSave}
      />

      <CategoriesModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        onChanged={() => void refreshCategories()}
      />

      {pendingDelete ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setPendingDelete(null)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-border-subtle bg-canvas p-5 shadow-panel">
            <h3 className="text-base font-extrabold text-ink">
              {t('common.delete')}
            </h3>
            <p className="mt-2 text-sm text-ink-soft">
              {t('products.confirmDelete')}
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                loading={deleting}
                className="flex-1"
                onClick={() => void handleDelete()}
              >
                {t('common.delete')}
              </Button>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
