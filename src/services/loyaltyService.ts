import { supabase } from '@/lib/supabase'
import type {
  LoyaltyLedgerEntry,
  LoyaltyLedgerStatus,
  LoyaltySettings,
  LoyaltySettingsUpdate,
} from '@/types/database'
import { roundMoney } from '@/utils/money'
import { withRetry } from '@/utils/retry'

function asError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

function toInt(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n) : fallback
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '')
}

function normalizeSettings(row: Record<string, unknown>): LoyaltySettings {
  return {
    id: Number(row.id) || 1,
    min_redeem_points: toInt(row.min_redeem_points, 500),
    lyd_per_100_points: roundMoney(Number(row.lyd_per_100_points) || 5),
    points_per_10_lyd: toInt(row.points_per_10_lyd, 1),
    is_enabled: row.is_enabled !== false,
    updated_at: String(row.updated_at ?? ''),
  }
}

function normalizeLedger(row: Record<string, unknown>): LoyaltyLedgerEntry {
  return {
    id: String(row.id ?? ''),
    order_ref: String(row.order_ref ?? ''),
    customer_name: String(row.customer_name ?? ''),
    customer_phone: String(row.customer_phone ?? ''),
    order_subtotal: roundMoney(Number(row.order_subtotal) || 0),
    points_earned: toInt(row.points_earned),
    points_redeemed: toInt(row.points_redeemed),
    discount_amount: roundMoney(Number(row.discount_amount) || 0),
    applied_code: String(row.applied_code ?? ''),
    status: (String(row.status || 'approved') as LoyaltyLedgerStatus) || 'approved',
    created_at: String(row.created_at ?? ''),
  }
}

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('loyalty_settings')
      .select('*')
      .eq('id', 1)
      .single()
    if (error) throw asError(error, 'Failed to load loyalty settings')
    return normalizeSettings(data as Record<string, unknown>)
  })
}

export async function updateLoyaltySettings(
  patch: LoyaltySettingsUpdate,
): Promise<LoyaltySettings> {
  return withRetry(async () => {
    const payload = {
      min_redeem_points: Math.max(0, Math.round(patch.min_redeem_points)),
      lyd_per_100_points: Math.max(0, roundMoney(patch.lyd_per_100_points)),
      points_per_10_lyd: Math.max(0, Math.round(patch.points_per_10_lyd)),
      is_enabled: Boolean(patch.is_enabled),
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await supabase
      .from('loyalty_settings')
      .update(payload)
      .eq('id', 1)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to update loyalty settings')
    return normalizeSettings(data as Record<string, unknown>)
  })
}

export async function lookupLoyaltyByPhone(
  phoneRaw: string,
): Promise<{ entries: LoyaltyLedgerEntry[]; netPoints: number }> {
  const phone = normalizePhone(phoneRaw)
  if (!phone) throw new Error('Enter a phone number')

  return withRetry(async () => {
    const { data, error } = await supabase
      .from('loyalty_ledger')
      .select('*')
      .ilike('customer_phone', `%${phone}%`)
      .order('created_at', { ascending: false })
    if (error) throw asError(error, 'Failed to lookup loyalty ledger')

    const entries = (data ?? []).map((row) =>
      normalizeLedger(row as Record<string, unknown>),
    )
    const netPoints = entries.reduce((sum, row) => {
      if (row.status === 'rejected') return sum
      return sum + row.points_earned - row.points_redeemed
    }, 0)
    return { entries, netPoints }
  })
}
