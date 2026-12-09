import { supabase } from '@/lib/supabase'
import type { DiscountCode, DiscountCodeInsert } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { withRetry } from '@/utils/retry'

function asError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

function normalize(row: Record<string, unknown>): DiscountCode {
  const typeRaw = String(row.discount_type ?? 'percent').toLowerCase()
  return {
    id: String(row.id ?? ''),
    code: String(row.code ?? ''),
    discount_type: typeRaw.includes('fixed') ? 'fixed' : 'percent',
    discount_value: roundMoney(Number(row.discount_value) || 0),
    min_order_amount: roundMoney(Number(row.min_order_amount) || 0),
    is_published: Boolean(row.is_published),
    is_active: row.is_active !== false,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    created_at: String(row.created_at ?? ''),
  }
}

function validate(input: DiscountCodeInsert): void {
  if (!normalizeCode(input.code)) throw new Error('Code is required')
  if (input.discount_type === 'percent') {
    if (input.discount_value <= 0 || input.discount_value > 100) {
      throw new Error('Percent must be between 1 and 100')
    }
  } else if (input.discount_value <= 0) {
    throw new Error('Fixed discount must be greater than 0')
  }
}

export async function listDiscountCodes(): Promise<DiscountCode[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw asError(error, 'Failed to load discount codes')
    return (data ?? []).map((row) => normalize(row as Record<string, unknown>))
  })
}

export async function createDiscountCode(
  input: DiscountCodeInsert,
): Promise<DiscountCode> {
  validate(input)
  return withRetry(async () => {
    const payload = {
      code: normalizeCode(input.code),
      discount_type: input.discount_type,
      discount_value: roundMoney(input.discount_value),
      min_order_amount: roundMoney(Math.max(0, input.min_order_amount || 0)),
      is_published: Boolean(input.is_published),
      is_active: input.is_active !== false,
      expires_at: input.expires_at,
    }
    const { data, error } = await supabase
      .from('discount_codes')
      .insert(payload)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to create discount code')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateDiscountCode(
  id: string,
  patch: Partial<DiscountCodeInsert>,
): Promise<DiscountCode> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { ...patch }
    if (typeof patch.code === 'string') next.code = normalizeCode(patch.code)
    if (typeof patch.discount_value === 'number') {
      next.discount_value = roundMoney(patch.discount_value)
    }
    if (typeof patch.min_order_amount === 'number') {
      next.min_order_amount = roundMoney(Math.max(0, patch.min_order_amount))
    }
    const { data, error } = await supabase
      .from('discount_codes')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to update discount code')
    return normalize(data as Record<string, unknown>)
  })
}

export async function deleteDiscountCode(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('discount_codes').delete().eq('id', id)
    if (error) throw asError(error, 'Failed to delete discount code')
  })
}
