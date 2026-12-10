import { supabase } from '@/lib/supabase'
import type {
  CustomerPointsSummary,
  LoyaltyLedgerEntry,
  LoyaltyLedgerStatus,
  LoyaltySettings,
  LoyaltySettingsUpdate,
} from '@/types/database'
import { roundMoney } from '@/utils/money'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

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

function summarize(entries: LoyaltyLedgerEntry[]): CustomerPointsSummary[] {
  const map = new Map<string, CustomerPointsSummary>()
  for (const entry of entries) {
    const phone = normalizePhone(entry.customer_phone)
    if (!phone) continue
    if (entry.status === 'rejected') continue
    const prev = map.get(phone) ?? {
      phone,
      customer_name: entry.customer_name || '',
      earned: 0,
      redeemed: 0,
      net: 0,
      orders: 0,
      last_at: entry.created_at,
    }
    prev.earned += entry.points_earned
    prev.redeemed += entry.points_redeemed
    prev.net = prev.earned - prev.redeemed
    prev.orders += 1
    if (entry.customer_name) prev.customer_name = entry.customer_name
    if (entry.created_at > prev.last_at) prev.last_at = entry.created_at
    map.set(phone, prev)
  }
  return Array.from(map.values()).sort((a, b) => b.net - a.net)
}

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('loyalty_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()

    throwIfError(error, 'تعذر تحميل إعدادات الولاء')

    if (!data) {
      return {
        id: 1,
        min_redeem_points: 500,
        lyd_per_100_points: 5,
        points_per_10_lyd: 1,
        is_enabled: true,
        updated_at: '',
      }
    }

    return normalizeSettings(data as Record<string, unknown>)
  })
}

export async function updateLoyaltySettings(
  patch: LoyaltySettingsUpdate,
): Promise<LoyaltySettings> {
  return withRetry(async () => {
    const payload = {
      id: 1,
      min_redeem_points: Math.max(0, Math.round(patch.min_redeem_points)),
      lyd_per_100_points: Math.max(0, roundMoney(patch.lyd_per_100_points)),
      points_per_10_lyd: Math.max(0, Math.round(patch.points_per_10_lyd)),
      is_enabled: Boolean(patch.is_enabled),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('loyalty_settings')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single()

    throwIfError(error, 'تعذر حفظ إعدادات الولاء')
    if (!data) throw new Error('تعذر حفظ إعدادات الولاء — لم يُرجع الصف')
    return normalizeSettings(data as Record<string, unknown>)
  })
}

export async function listLoyaltyLedger(
  limit = 200,
): Promise<LoyaltyLedgerEntry[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('loyalty_ledger')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)
    throwIfError(error, 'تعذر تحميل سجل الولاء')
    return (data ?? []).map((row) =>
      normalizeLedger(row as Record<string, unknown>),
    )
  })
}

export async function listCustomerPointsSummaries(): Promise<
  CustomerPointsSummary[]
> {
  const entries = await listLoyaltyLedger(500)
  return summarize(entries)
}

export async function lookupLoyaltyByPhone(
  phoneRaw: string,
): Promise<{
  entries: LoyaltyLedgerEntry[]
  summary: CustomerPointsSummary | null
}> {
  const phone = normalizePhone(phoneRaw)
  if (!phone) throw new Error('أدخل رقم الهاتف')

  return withRetry(async () => {
    const { data, error } = await supabase
      .from('loyalty_ledger')
      .select('*')
      .ilike('customer_phone', `%${phone}%`)
      .order('created_at', { ascending: false })
    throwIfError(error, 'تعذر البحث في سجل الولاء')

    const entries = (data ?? []).map((row) =>
      normalizeLedger(row as Record<string, unknown>),
    )
    const summaries = summarize(entries)
    return {
      entries,
      summary:
        summaries.find(
          (s) => s.phone.endsWith(phone) || phone.endsWith(s.phone),
        ) ??
        summaries[0] ??
        null,
    }
  })
}
