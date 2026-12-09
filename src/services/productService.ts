import { STORAGE_BUCKET, publicStorageUrl, supabase } from '@/lib/supabase'
import type { Product, ProductInsert, ProductUpdate } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { withRetry } from '@/utils/retry'

function asError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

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

export async function listProducts(): Promise<Product[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
    if (error) throw asError(error, 'Failed to load products')
    return (data ?? []).map((row) => normalizeProduct(row as Record<string, unknown>))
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
    }
    const { data, error } = await supabase
      .from('products')
      .insert(payload)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to create product')
    return normalizeProduct(data as Record<string, unknown>)
  })
}

export async function updateProduct(
  id: string,
  patch: ProductUpdate,
): Promise<Product> {
  return withRetry(async () => {
    const next: Record<string, unknown> = {
      ...patch,
      updated_at: new Date().toISOString(),
    }
    if (typeof patch.price === 'number') next.price = roundMoney(patch.price)
    if (patch.old_price !== undefined) {
      next.old_price =
        patch.old_price == null ? null : roundMoney(patch.old_price)
    }
    if (typeof patch.stock === 'number') {
      next.stock = Math.max(0, Math.round(patch.stock))
    }
    const { data, error } = await supabase
      .from('products')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to update product')
    return normalizeProduct(data as Record<string, unknown>)
  })
}

export async function deleteProduct(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) throw asError(error, 'Failed to delete product')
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
    throw new Error('Unsupported image type')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds 5MB')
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
    // Fallback: data URL so admin still works without a storage bucket
    onProgress?.(50)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error(error.message || 'Upload failed'))
      reader.readAsDataURL(file)
    })
    onProgress?.(100)
    return dataUrl
  }

  onProgress?.(100)
  return publicStorageUrl(path)
}
