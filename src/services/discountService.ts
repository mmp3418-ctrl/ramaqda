import { supabase } from '@/lib/supabase'
import type { DiscountCode, DiscountCodeInsert } from '@/types/database'
import { isCodeExpired } from '@/utils/discountStatus'
import { roundMoney } from '@/utils/money'
import {
  asBool,
  asTrimmedString,
  assertAffectedRows,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

function normalize(row: Record<string, unknown>): DiscountCode {
  const typeRaw = String(row.discount_type ?? 'percent').toLowerCase()
  return {
    id: asTrimmedString(row.id),
    code: asTrimmedString(row.code),
    discount_type: typeRaw.includes('fixed') ? 'fixed' : 'percent',
    discount_value: roundMoney(Number(row.discount_value) || 0),
    min_order_amount: roundMoney(Number(row.min_order_amount) || 0),
    is_published: asBool(row.is_published, false),
    is_active: row.is_active !== false,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    is_used: asBool(row.is_used, false),
    used_at: row.used_at ? String(row.used_at) : null,
    used_by_phone: asTrimmedString(row.used_by_phone),
    created_at: asTrimmedString(row.created_at),
  }
}

function validate(input: DiscountCodeInsert): void {
  if (!normalizeCode(input.code)) throw new Error('أدخل كود الخصم')
  if (input.discount_type === 'percent') {
    if (input.discount_value <= 0 || input.discount_value > 100) {
      throw new Error('نسبة الخصم يجب أن تكون بين 1 و 100')
    }
  } else if (input.discount_value <= 0) {
    throw new Error('قيمة الخصم يجب أن تكون أكبر من صفر')
  }
}

export async function listDiscountCodes(): Promise<DiscountCode[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*')
      .order('created_at', { ascending: false })
    throwIfError(error, 'تعذر تحميل أكواد الخصم')
    const rows = (data ?? []).map((row) =>
      normalize(row as Record<string, unknown>),
    )
    await syncExpiredCodes(rows)
    const { data: fresh, error: freshError } = await supabase
      .from('discount_codes')
      .select('*')
      .order('created_at', { ascending: false })
    throwIfError(freshError, 'تعذر تحميل أكواد الخصم')
    return (fresh ?? data ?? []).map((row) =>
      normalize(row as Record<string, unknown>),
    )
  })
}

async function syncExpiredCodes(rows: DiscountCode[]): Promise<void> {
  const expired = rows.filter((row) => isCodeExpired(row) && !row.is_used)
  if (expired.length === 0) return

  await Promise.all(
    expired.map(async (row) => {
      const { error } = await supabase
        .from('discount_codes')
        .update({
          is_used: true,
          is_active: false,
          used_at: row.used_at || nowIso(),
          used_by_phone: row.used_by_phone || '',
          updated_at: nowIso(),
        })
        .eq('id', row.id)
      if (error) {
        console.error('Failed to sync expired discount code', row.id, error)
      }
    }),
  )
}

export async function createDiscountCode(
  input: DiscountCodeInsert,
): Promise<DiscountCode> {
  validate(input)
  return withRetry(async () => {
    const payload = stripUndefined({
      code: normalizeCode(input.code),
      discount_type: input.discount_type,
      discount_value: roundMoney(Math.max(0, Number(input.discount_value) || 0)),
      min_order_amount: roundMoney(
        Math.max(0, Number(input.min_order_amount) || 0),
      ),
      is_published: asBool(input.is_published, false),
      is_active: input.is_active !== false,
      expires_at: input.expires_at || null,
      is_used: false,
      used_at: null,
      used_by_phone: '',
      updated_at: nowIso(),
    })
    const { data, error } = await supabase
      .from('discount_codes')
      .insert(payload)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر إنشاء كود الخصم')
    return normalize(row as Record<string, unknown>)
  })
}

export async function updateDiscountCode(
  id: string,
  patch: Partial<DiscountCodeInsert>,
): Promise<DiscountCode> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { updated_at: nowIso() }
    if (patch.code !== undefined) next.code = normalizeCode(patch.code)
    if (patch.discount_type !== undefined) next.discount_type = patch.discount_type
    if (patch.discount_value !== undefined) {
      next.discount_value = roundMoney(
        Math.max(0, Number(patch.discount_value) || 0),
      )
    }
    if (patch.min_order_amount !== undefined) {
      next.min_order_amount = roundMoney(
        Math.max(0, Number(patch.min_order_amount) || 0),
      )
    }
    if (patch.is_published !== undefined) {
      next.is_published = asBool(patch.is_published, false)
    }
    if (patch.is_active !== undefined) next.is_active = asBool(patch.is_active, true)
    if (patch.expires_at !== undefined) next.expires_at = patch.expires_at || null
    if (patch.is_used !== undefined) next.is_used = asBool(patch.is_used, false)
    if (patch.used_at !== undefined) next.used_at = patch.used_at
    if (patch.used_by_phone !== undefined) {
      next.used_by_phone = asTrimmedString(patch.used_by_phone)
    }

    const { data, error } = await supabase
      .from('discount_codes')
      .update(stripUndefined(next))
      .eq('id', id)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر تحديث كود الخصم')
    return normalize(row as Record<string, unknown>)
  })
}

export async function markDiscountCodeUsed(
  id: string,
  phone = '',
): Promise<DiscountCode> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('discount_codes')
      .update({
        is_used: true,
        is_active: false,
        used_at: nowIso(),
        used_by_phone: phone.replace(/\D/g, ''),
        updated_at: nowIso(),
      })
      .eq('id', id)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر تعليم الكود كمستخدم')
    return normalize(row as Record<string, unknown>)
  })
}

export async function resetDiscountCodeUsage(id: string): Promise<DiscountCode> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('discount_codes')
      .update({
        is_used: false,
        used_at: null,
        used_by_phone: '',
        is_active: true,
        updated_at: nowIso(),
      })
      .eq('id', id)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر إعادة تفعيل الكود')
    return normalize(row as Record<string, unknown>)
  })
}

export async function deleteDiscountCode(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('discount_codes')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف كود الخصم')
  })
}
