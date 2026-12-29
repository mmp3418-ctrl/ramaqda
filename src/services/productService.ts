import { supabase } from '@/lib/supabase'
import type { Product, ProductInsert, ProductUpdate } from '@/types/database'
import { uploadMediaImage } from '@/utils/mediaUpload'
import { roundMoney } from '@/utils/money'
import {
  asBool,
  asNonNegInt,
  asTrimmedString,
  assertAffectedRows,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalizeProduct(row: Record<string, unknown>): Product {
  return {
    id: asTrimmedString(row.id),
    sku: asTrimmedString(row.sku),
    name_ar: asTrimmedString(row.name_ar),
    name_en: asTrimmedString(row.name_en),
    description_ar: asTrimmedString(row.description_ar),
    description_en: asTrimmedString(row.description_en),
    category_ar: asTrimmedString(row.category_ar),
    category_en: asTrimmedString(row.category_en),
    price: roundMoney(Number(row.price) || 0),
    old_price:
      row.old_price == null || row.old_price === ''
        ? null
        : roundMoney(Number(row.old_price) || 0),
    discount_percent: roundMoney(
      Math.max(0, Math.min(100, Number(row.discount_percent) || 0)),
    ),
    discount_amount: roundMoney(Math.max(0, Number(row.discount_amount) || 0)),
    stock: asNonNegInt(row.stock),
    image_url: asTrimmedString(row.image_url),
    is_featured: asBool(row.is_featured, false),
    is_offer: asBool(row.is_offer, false),
    is_active: row.is_active !== false,
    is_out_of_stock: asBool(row.is_out_of_stock, false),
    sort_order: asNonNegInt(row.sort_order),
    created_at: asTrimmedString(row.created_at),
    updated_at: asTrimmedString(row.updated_at),
  }
}

function toProductPayload(input: ProductInsert | ProductUpdate) {
  const payload: Record<string, unknown> = {}

  if (input.sku !== undefined) payload.sku = asTrimmedString(input.sku)
  if (input.name_ar !== undefined) payload.name_ar = asTrimmedString(input.name_ar)
  if (input.name_en !== undefined) payload.name_en = asTrimmedString(input.name_en)
  if (input.description_ar !== undefined) {
    payload.description_ar = asTrimmedString(input.description_ar)
  }
  if (input.description_en !== undefined) {
    payload.description_en = asTrimmedString(input.description_en)
  }
  if (input.category_ar !== undefined) {
    payload.category_ar = asTrimmedString(input.category_ar)
  }
  if (input.category_en !== undefined) {
    payload.category_en = asTrimmedString(input.category_en)
  }
  if (input.price !== undefined) {
    payload.price = roundMoney(Math.max(0, Number(input.price) || 0))
  }
  if (input.old_price !== undefined) {
    payload.old_price =
      input.old_price == null ? null : roundMoney(Math.max(0, Number(input.old_price) || 0))
  }
  if (input.discount_percent !== undefined) {
    payload.discount_percent = roundMoney(
      Math.max(0, Math.min(100, Number(input.discount_percent) || 0)),
    )
  }
  if (input.discount_amount !== undefined) {
    payload.discount_amount = roundMoney(
      Math.max(0, Number(input.discount_amount) || 0),
    )
  }
  if (input.stock !== undefined) payload.stock = asNonNegInt(input.stock)
  if (input.image_url !== undefined) {
    payload.image_url = asTrimmedString(input.image_url)
  }
  if (input.is_featured !== undefined) {
    payload.is_featured = asBool(input.is_featured, false)
  }
  if (input.is_offer !== undefined) payload.is_offer = asBool(input.is_offer, false)
  if (input.is_active !== undefined) payload.is_active = asBool(input.is_active, true)
  if (input.is_out_of_stock !== undefined) {
    payload.is_out_of_stock = asBool(input.is_out_of_stock, false)
  }
  if (input.sort_order !== undefined) {
    payload.sort_order = asNonNegInt(input.sort_order)
  }

  return stripUndefined(payload)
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
    const payload = stripUndefined({
      sku: asTrimmedString(input.sku),
      name_ar: asTrimmedString(input.name_ar),
      name_en: asTrimmedString(input.name_en),
      description_ar: asTrimmedString(input.description_ar),
      description_en: asTrimmedString(input.description_en),
      category_ar: asTrimmedString(input.category_ar),
      category_en: asTrimmedString(input.category_en),
      price: roundMoney(Math.max(0, Number(input.price) || 0)),
      old_price:
        input.old_price == null
          ? null
          : roundMoney(Math.max(0, Number(input.old_price) || 0)),
      discount_percent: roundMoney(
        Math.max(0, Math.min(100, Number(input.discount_percent) || 0)),
      ),
      discount_amount: roundMoney(
        Math.max(0, Number(input.discount_amount) || 0),
      ),
      stock: asNonNegInt(input.stock),
      image_url: asTrimmedString(input.image_url),
      is_featured: asBool(input.is_featured, false),
      is_offer: asBool(input.is_offer, false),
      is_active: input.is_active !== false,
      is_out_of_stock: asBool(input.is_out_of_stock, false),
      sort_order: asNonNegInt(input.sort_order),
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('products')
      .insert(payload)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر إنشاء المنتج')
    return normalizeProduct(row as Record<string, unknown>)
  })
}

export async function updateProduct(
  id: string,
  patch: ProductUpdate,
): Promise<Product> {
  return withRetry(async () => {
    const payload = {
      ...toProductPayload(patch),
      updated_at: nowIso(),
    }

    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر تحديث المنتج')
    return normalizeProduct(row as Record<string, unknown>)
  })
}

export async function setProductOutOfStock(
  id: string,
  isOutOfStock: boolean,
): Promise<Product> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('products')
      .update({
        is_out_of_stock: Boolean(isOutOfStock),
        updated_at: nowIso(),
      })
      .eq('id', id)
      .select('*')
      .single()

    throwIfError(error, 'تعذر تحديث حالة التوفر')
    const row = assertWrittenRow(data, error, 'تعذر تحديث حالة التوفر')
    const product = normalizeProduct(row as Record<string, unknown>)
    if (product.is_out_of_stock !== Boolean(isOutOfStock)) {
      throw new Error('لم يُحفظ وضع نفذت الكمية — أعد المحاولة')
    }
    return product
  })
}

export async function deleteProduct(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف المنتج')
  })
}

export async function uploadProductImage(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  return uploadMediaImage(file, 'products', onProgress)
}

export async function uploadOfferImage(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  return uploadMediaImage(file, 'offers', onProgress)
}

export async function uploadContentImage(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  return uploadMediaImage(file, 'content', onProgress)
}
