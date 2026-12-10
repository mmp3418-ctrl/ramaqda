import { supabase } from '@/lib/supabase'
import type { Category, CategoryInsert, CategoryUpdate } from '@/types/database'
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

function normalize(row: Record<string, unknown>): Category {
  const nameAr = asTrimmedString(row.name_ar)
  return {
    id: asTrimmedString(row.id),
    name_ar: nameAr,
    name_en: asTrimmedString(row.name_en) || nameAr,
    is_active: row.is_active !== false,
    sort_order: asNonNegInt(row.sort_order),
    created_at: asTrimmedString(row.created_at),
    updated_at: asTrimmedString(row.updated_at),
  }
}

export async function listCategories(): Promise<Category[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    throwIfError(error, 'تعذر تحميل التصنيفات')
    return (data ?? []).map((row) => normalize(row as Record<string, unknown>))
  })
}

export async function listActiveCategories(): Promise<Category[]> {
  const rows = await listCategories()
  return rows.filter((row) => row.is_active)
}

export async function createCategory(input: CategoryInsert): Promise<Category> {
  return withRetry(async () => {
    const nameAr = asTrimmedString(input.name_ar)
    if (!nameAr) throw new Error('أدخل اسم التصنيف')

    const payload = stripUndefined({
      name_ar: nameAr,
      name_en: asTrimmedString(input.name_en) || nameAr,
      is_active: input.is_active !== false,
      sort_order: asNonNegInt(input.sort_order),
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('categories')
      .insert(payload)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر إضافة التصنيف')
    return normalize(row as Record<string, unknown>)
  })
}

export async function updateCategory(
  id: string,
  patch: CategoryUpdate,
): Promise<Category> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { updated_at: nowIso() }
    if (patch.name_ar !== undefined) {
      const nameAr = asTrimmedString(patch.name_ar)
      if (!nameAr) throw new Error('أدخل اسم التصنيف')
      next.name_ar = nameAr
      next.name_en = asTrimmedString(patch.name_en) || nameAr
    } else if (patch.name_en !== undefined) {
      next.name_en = asTrimmedString(patch.name_en)
    }
    if (patch.is_active !== undefined) next.is_active = asBool(patch.is_active, true)
    if (patch.sort_order !== undefined) next.sort_order = asNonNegInt(patch.sort_order)

    const { data, error } = await supabase
      .from('categories')
      .update(stripUndefined(next))
      .eq('id', id)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر تحديث التصنيف')
    return normalize(row as Record<string, unknown>)
  })
}

export async function deleteCategory(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف التصنيف')
  })
}
