import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ImageDropzone } from '@/components/ui/ImageDropzone'
import { useLanguage } from '@/context/LanguageContext'
import { uploadProductImage } from '@/services/productService'
import type { Product, ProductInsert } from '@/types/database'
import { parseIntInput, parseLydInput } from '@/utils/money'

interface ProductFormModalProps {
  open: boolean
  product: Product | null
  onClose: () => void
  onSave: (payload: ProductInsert, id?: string) => Promise<void>
}

interface FormState {
  sku: string
  name_ar: string
  name_en: string
  description_ar: string
  description_en: string
  category_ar: string
  category_en: string
  price: string
  old_price: string
  stock: string
  image_url: string
  is_featured: boolean
  is_offer: boolean
  is_active: boolean
  sort_order: string
}

function emptyForm(): FormState {
  return {
    sku: '',
    name_ar: '',
    name_en: '',
    description_ar: '',
    description_en: '',
    category_ar: '',
    category_en: '',
    price: '',
    old_price: '',
    stock: '0',
    image_url: '',
    is_featured: false,
    is_offer: false,
    is_active: true,
    sort_order: '0',
  }
}

function fromProduct(product: Product): FormState {
  return {
    sku: product.sku,
    name_ar: product.name_ar,
    name_en: product.name_en,
    description_ar: product.description_ar,
    description_en: product.description_en,
    category_ar: product.category_ar,
    category_en: product.category_en,
    price: String(product.price),
    old_price: product.old_price == null ? '' : String(product.old_price),
    stock: String(product.stock),
    image_url: product.image_url || '',
    is_featured: product.is_featured,
    is_offer: product.is_offer,
    is_active: product.is_active,
    sort_order: String(product.sort_order || 0),
  }
}

export function ProductFormModal({
  open,
  product,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const { t, locale } = useLanguage()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setForm(product ? fromProduct(product) : emptyForm())
    setError(null)
    setSaving(false)
  }, [open, product])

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
    if (!form.name_ar.trim() && !form.name_en.trim()) {
      setError(locale === 'ar' ? 'اسم المنتج مطلوب' : 'Product name is required')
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

    const payload: ProductInsert = {
      sku: form.sku.trim(),
      name_ar: form.name_ar.trim(),
      name_en: form.name_en.trim(),
      description_ar: form.description_ar.trim(),
      description_en: form.description_en.trim(),
      category_ar: form.category_ar.trim(),
      category_en: form.category_en.trim(),
      price,
      old_price: oldPrice,
      stock: stock ?? 0,
      image_url: form.image_url.trim(),
      is_featured: form.is_featured,
      is_offer: form.is_offer,
      is_active: form.is_active,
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
            {product
              ? locale === 'ar'
                ? 'تعديل منتج'
                : 'Edit product'
              : locale === 'ar'
                ? 'إضافة منتج'
                : 'Add product'}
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
              <TextField label="SKU" value={form.sku} onChange={(e) => patch('sku', e.target.value)} />
              <TextField
                label={locale === 'ar' ? 'المخزون' : 'Stock'}
                className="tabular-nums"
                inputMode="numeric"
                value={form.stock}
                onChange={(e) => patch('stock', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="الاسم عربي" value={form.name_ar} onChange={(e) => patch('name_ar', e.target.value)} />
              <TextField label="Name EN" value={form.name_en} onChange={(e) => patch('name_en', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextAreaField label="الوصف عربي" rows={3} value={form.description_ar} onChange={(e) => patch('description_ar', e.target.value)} />
              <TextAreaField label="Description EN" rows={3} value={form.description_en} onChange={(e) => patch('description_en', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="التصنيف عربي" value={form.category_ar} onChange={(e) => patch('category_ar', e.target.value)} />
              <TextField label="Category EN" value={form.category_en} onChange={(e) => patch('category_en', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label={locale === 'ar' ? 'السعر (د.ل)' : 'Price (LYD)'}
                className="tabular-nums"
                inputMode="decimal"
                value={form.price}
                onChange={(e) => patch('price', e.target.value)}
                required
              />
              <TextField
                label={locale === 'ar' ? 'السعر القديم' : 'Old price'}
                className="tabular-nums"
                inputMode="decimal"
                value={form.old_price}
                onChange={(e) => patch('old_price', e.target.value)}
              />
            </div>
            <TextField
              label={locale === 'ar' ? 'ترتيب العرض' : 'Sort order'}
              className="tabular-nums"
              inputMode="numeric"
              value={form.sort_order}
              onChange={(e) => patch('sort_order', e.target.value)}
            />
            <TextField
              label={locale === 'ar' ? 'رابط الصورة' : 'Image URL'}
              value={form.image_url}
              onChange={(e) => patch('image_url', e.target.value)}
              placeholder="https://"
            />
            <ImageDropzone
              value={form.image_url || null}
              onChange={(url) => patch('image_url', url || '')}
              onUpload={handleUpload}
              disabled={saving}
            />
            <div className="grid grid-cols-3 gap-2">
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
