import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FieldShell, TextAreaField, TextField } from '@/components/ui/Field'
import { ImageDropzone } from '@/components/ui/ImageDropzone'
import { useLanguage } from '@/context/LanguageContext'
import { uploadProductImage } from '@/services/productService'
import type { Category, Product, ProductInsert } from '@/types/database'
import { parseIntInput, parseLydInput } from '@/utils/money'

interface ProductFormModalProps {
  open: boolean
  product: Product | null
  categories: Category[]
  onClose: () => void
  onSave: (payload: ProductInsert, id?: string) => Promise<void>
  onManageCategories?: () => void
}

interface FormState {
  sku: string
  name_ar: string
  description_ar: string
  category_ar: string
  price: string
  old_price: string
  discount_percent: string
  discount_amount: string
  stock: string
  image_url: string
  is_featured: boolean
  is_offer: boolean
  is_active: boolean
  is_out_of_stock: boolean
  sort_order: string
}

function emptyForm(defaultCategory = ''): FormState {
  return {
    sku: '',
    name_ar: '',
    description_ar: '',
    category_ar: defaultCategory,
    price: '',
    old_price: '',
    discount_percent: '0',
    discount_amount: '0',
    stock: '0',
    image_url: '',
    is_featured: false,
    is_offer: false,
    is_active: true,
    is_out_of_stock: false,
    sort_order: '0',
  }
}

function fromProduct(product: Product): FormState {
  return {
    sku: product.sku,
    name_ar: product.name_ar,
    description_ar: product.description_ar,
    category_ar: product.category_ar,
    price: String(product.price),
    old_price: product.old_price == null ? '' : String(product.old_price),
    discount_percent: String(product.discount_percent || 0),
    discount_amount: String(product.discount_amount || 0),
    stock: String(product.stock),
    image_url: product.image_url || '',
    is_featured: product.is_featured,
    is_offer: product.is_offer,
    is_active: product.is_active,
    is_out_of_stock: Boolean(product.is_out_of_stock),
    sort_order: String(product.sort_order || 0),
  }
}

export function ProductFormModal({
  open,
  product,
  categories,
  onClose,
  onSave,
  onManageCategories,
}: ProductFormModalProps) {
  const { t } = useLanguage()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const active = categories.filter((c) => c.is_active)
    const defaultCat = active[0]?.name_ar || categories[0]?.name_ar || ''
    setForm(product ? fromProduct(product) : emptyForm(defaultCat))
    setError(null)
    setSaving(false)
  }, [open, product, categories])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, saving])

  const patch = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleUpload = useCallback(async (file: File) => uploadProductImage(file), [])

  if (!open) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const price = parseLydInput(form.price)
    const stock = parseIntInput(form.stock || '0')
    const nameAr = form.name_ar.trim()
    const categoryAr = form.category_ar.trim()

    if (!nameAr) {
      setError('اسم المنتج مطلوب')
      return
    }
    if (!categoryAr) {
      setError('اختر تصنيفاً للمنتج')
      return
    }
    if (price === null) {
      setError(t('products.invalidPrice'))
      return
    }
    const oldRaw = form.old_price.trim()
    const oldPrice = oldRaw === '' ? null : parseLydInput(oldRaw)
    if (oldRaw !== '' && oldPrice === null) {
      setError(t('products.invalidPrice'))
      return
    }
    const discountPercent = parseLydInput(form.discount_percent || '0')
    const discountAmount = parseLydInput(form.discount_amount || '0')
    if (discountPercent === null || discountAmount === null) {
      setError(t('products.invalidDiscount'))
      return
    }
    if (discountPercent > 100) {
      setError(t('products.invalidDiscount'))
      return
    }

    const matched = categories.find((c) => c.name_ar === categoryAr)
    const categoryEn = matched?.name_en || categoryAr
    const isOffer =
      form.is_offer || discountPercent > 0 || discountAmount > 0 || oldPrice != null

    const payload: ProductInsert = {
      sku: form.sku.trim(),
      name_ar: nameAr,
      name_en: nameAr,
      description_ar: form.description_ar.trim(),
      description_en: form.description_ar.trim(),
      category_ar: categoryAr,
      category_en: categoryEn,
      price,
      old_price: oldPrice,
      discount_percent: discountPercent,
      discount_amount: discountAmount,
      stock: stock ?? 0,
      image_url: form.image_url.trim(),
      is_featured: form.is_featured,
      is_offer: isOffer,
      is_active: form.is_active,
      is_out_of_stock: form.is_out_of_stock,
      sort_order: parseIntInput(form.sort_order) ?? 0,
    }

    setSaving(true)
    setError(null)
    try {
      await onSave(payload, product?.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const selectOptions = categories.length
    ? categories
    : form.category_ar
      ? [
          {
            id: 'legacy',
            name_ar: form.category_ar,
            name_en: form.category_ar,
            is_active: true,
            sort_order: 0,
            created_at: '',
            updated_at: '',
          } satisfies Category,
        ]
      : []

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-scrim/45"
        aria-label={t('common.cancel')}
        disabled={saving}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-canvas shadow-panel sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <h2 className="text-base font-extrabold text-ink">
            {product ? 'تعديل منتج' : 'إضافة منتج'}
          </h2>
          <button
            type="button"
            className="rounded-md p-2 text-ink hover:bg-surface-muted"
            onClick={onClose}
            disabled={saving}
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label="رمز المنتج (SKU)"
                value={form.sku}
                onChange={(e) => patch('sku', e.target.value)}
              />
              <TextField
                label="المخزون"
                className="tabular-nums"
                inputMode="numeric"
                value={form.stock}
                onChange={(e) => patch('stock', e.target.value)}
              />
            </div>

            <TextField
              label="اسم المنتج"
              value={form.name_ar}
              onChange={(e) => patch('name_ar', e.target.value)}
              required
            />
            <TextAreaField
              label="الوصف"
              rows={3}
              value={form.description_ar}
              onChange={(e) => patch('description_ar', e.target.value)}
            />

            <FieldShell label="التصنيف">
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  className="field-input flex-1"
                  value={form.category_ar}
                  onChange={(e) => patch('category_ar', e.target.value)}
                  required
                >
                  <option value="">اختر تصنيفاً</option>
                  {selectOptions.map((cat) => (
                    <option key={cat.id} value={cat.name_ar}>
                      {cat.name_ar}
                      {!cat.is_active ? ' (متوقف)' : ''}
                    </option>
                  ))}
                </select>
                {onManageCategories ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0"
                    onClick={onManageCategories}
                  >
                    إدارة التصنيفات
                  </Button>
                ) : null}
              </div>
            </FieldShell>

            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="السعر (د.ل)"
                className="tabular-nums"
                inputMode="decimal"
                value={form.price}
                onChange={(e) => patch('price', e.target.value)}
                required
              />
              <TextField
                label="السعر السابق"
                className="tabular-nums"
                inputMode="decimal"
                value={form.old_price}
                onChange={(e) => patch('old_price', e.target.value)}
              />
              <TextField
                label="نسبة الخصم %"
                className="tabular-nums"
                inputMode="decimal"
                value={form.discount_percent}
                onChange={(e) => patch('discount_percent', e.target.value)}
              />
              <TextField
                label="قيمة الخصم (د.ل)"
                className="tabular-nums"
                inputMode="decimal"
                value={form.discount_amount}
                onChange={(e) => patch('discount_amount', e.target.value)}
              />
            </div>

            <TextField
              label="ترتيب العرض"
              className="tabular-nums"
              inputMode="numeric"
              value={form.sort_order}
              onChange={(e) => patch('sort_order', e.target.value)}
            />

            <ImageDropzone
              label="صورة المنتج"
              value={form.image_url || null}
              onChange={(url) => patch('image_url', url || '')}
              onUpload={handleUpload}
              disabled={saving}
            />

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['is_featured', t('products.featured')],
                  ['is_offer', t('products.offer')],
                  ['is_active', t('common.active')],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-xs font-bold text-ink"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-brand)]"
                    checked={form[key]}
                    onChange={(e) => patch(key, e.target.checked)}
                  />
                  {label}
                </label>
              ))}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.is_out_of_stock}
              disabled={saving}
              onClick={() => patch('is_out_of_stock', !form.is_out_of_stock)}
              className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-md border px-3 text-sm font-bold transition duration-200 disabled:opacity-60 ${
                form.is_out_of_stock
                  ? 'border-warning/40 bg-warning/10 text-warning'
                  : 'border-border-subtle bg-surface-muted text-ink'
              }`}
            >
              <span>نفذت الكمية</span>
              <span className="text-xs">
                {form.is_out_of_stock ? 'غير متوفر / نفذت الكمية' : 'موجود'}
              </span>
            </button>
            {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
          </div>
          <div className="flex gap-2 border-t border-border-subtle px-4 py-3">
            <Button type="submit" loading={saving} className="flex-1">
              {t('common.save')}
            </Button>
            <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
