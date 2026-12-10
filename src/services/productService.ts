import { STORAGE_BUCKET, publicStorageUrl, supabase } from '@/lib/supabase'
import type { Product, ProductInsert, ProductUpdate } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalizeProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id ?? ''),
    sku: String(row.sku ?? ''),
    name_ar: String(row.name_ar ?? ''),
    name_en: String(row.name_en ?? ''),
    description_ar: String(row.description_ar ?? ''),
    description_en: String(row.description_en ?? ''),
    category_ar: String(row.category_ar ?? ''),
    category_en: String(row.category_en ?? ''),
    price: roundMoney(Number(row.price) || 0),
    old_price:
      row.old_price == null || row.old_price === ''
        ? null
        : roundMoney(Number(row.old_price) || 0),
    stock: Math.max(0, Math.round(Number(row.stock) || 0)),
    image_url: String(row.image_url ?? ''),
    is_featured: Boolean(row.is_featured),
    is_offer: Boolean(row.is_offer),
    is_active: row.is_active !== false,
    sort_order: Math.round(Number(row.sort_order) || 0),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

function toProductPayload(input: ProductInsert | ProductUpdate) {
  const payload: Record<string, unknown> = {}

  if (input.sku !== undefined) payload.sku = String(input.sku).trim()
  if (input.name_ar !== undefined) payload.name_ar = String(input.name_ar).trim()
  if (input.name_en !== undefined) payload.name_en = String(input.name_en).trim()
  if (input.description_ar !== undefined) {
    payload.description_ar = String(input.description_ar).trim()
  }
  if (input.description_en !== undefined) {
    payload.description_en = String(input.description_en).trim()
  }
  if (input.category_ar !== undefined) {
    payload.category_ar = String(input.category_ar).trim()
  }
  if (input.category_en !== undefined) {
    payload.category_en = String(input.category_en).trim()
  }
  if (input.price !== undefined) payload.price = roundMoney(Number(input.price) || 0)
  if (input.old_price !== undefined) {
    payload.old_price =
      input.old_price == null ? null : roundMoney(Number(input.old_price) || 0)
  }
  if (input.stock !== undefined) {
    payload.stock = Math.max(0, Math.round(Number(input.stock) || 0))
  }
  if (input.image_url !== undefined) {
    payload.image_url = String(input.image_url || '').trim()
  }
  if (input.is_featured !== undefined) payload.is_featured = Boolean(input.is_featured)
  if (input.is_offer !== undefined) payload.is_offer = Boolean(input.is_offer)
  if (input.is_active !== undefined) payload.is_active = Boolean(input.is_active)
  if (input.sort_order !== undefined) {
    payload.sort_order = Math.max(0, Math.round(Number(input.sort_order) || 0))
  }

  return payload
}

export async function listProducts(): Promise<Product[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
    throwIfError(error, 'تعذر تحميل المنتجات')
    return (data ?? []).map((row) =>
      normalizeProduct(row as Record<string, unknown>),
    )
  })
}

export async function createProduct(input: ProductInsert): Promise<Product> {
  return withRetry(async () => {
    const payload = {
      sku: input.sku.trim(),
      name_ar: input.name_ar.trim(),
      name_en: input.name_en.trim(),
      description_ar: input.description_ar.trim(),
      description_en: input.description_en.trim(),
      category_ar: input.category_ar.trim(),
      category_en: input.category_en.trim(),
      price: roundMoney(input.price),
      old_price: input.old_price == null ? null : roundMoney(input.old_price),
      stock: Math.max(0, Math.round(input.stock || 0)),
      image_url: input.image_url?.trim() || '',
      is_featured: Boolean(input.is_featured),
      is_offer: Boolean(input.is_offer),
      is_active: input.is_active !== false,
      sort_order: Math.max(0, Math.round(input.sort_order || 0)),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('products')
      .insert(payload)
      .select('*')
      .single()

    throwIfError(error, 'تعذر إنشاء المنتج')
    if (!data) throw new Error('تعذر إنشاء المنتج — لم يُرجع الصف')
    return normalizeProduct(data as Record<string, unknown>)
  })
}

export async function updateProduct(
  id: string,
  patch: ProductUpdate,
): Promise<Product> {
  return withRetry(async () => {
    const payload = {
      ...toProductPayload(patch),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single()

    throwIfError(error, 'تعذر تحديث المنتج')
    if (!data) throw new Error('تعذر تحديث المنتج — لم يُرجع الصف')
    return normalizeProduct(data as Record<string, unknown>)
  })
}

export async function deleteProduct(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('products').delete().eq('id', id)
    throwIfError(error, 'تعذر حذف المنتج')
  })
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export async function uploadProductImage(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) && !file.type.startsWith('image/')) {
    throw new Error('نوع الصورة غير مدعوم')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('حجم الصورة يتجاوز 5 ميغابايت')
  }

  onProgress?.(15)
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `products/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'image/jpeg',
  })

  if (error) {
    onProgress?.(50)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () =>
        reject(new Error(error.message || 'تعذر رفع الصورة'))
      reader.readAsDataURL(file)
    })
    onProgress?.(100)
    return dataUrl
  }

  onProgress?.(100)
  return publicStorageUrl(path)
}
