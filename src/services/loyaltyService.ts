import { supabase } from '@/lib/supabase'
import type {
  CustomerPointsSummary,
  LoyaltyAwardResult,
  LoyaltyBalance,
  LoyaltyLedgerEntry,
  LoyaltyLedgerStatus,
  LoyaltySettings,
  LoyaltySettingsUpdate,
} from '@/types/database'
import { createLocalId } from '@/utils/id'
import { roundMoney } from '@/utils/money'
import { normalizePhone, phoneMatchKey, phonesMatch } from '@/utils/phone'
import {
  asBool,
  asNonNegInt,
  asTrimmedString,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

export { normalizePhone } from '@/utils/phone'

const LOYALTY_ID = 1

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === 'PGRST205' ||
    /could not find the table/i.test(error.message || '') ||
    /schema cache/i.test(error.message || '')
  )
}

function normalizeSettings(row: Record<string, unknown>): LoyaltySettings {
  return {
    id: Number(row.id) || LOYALTY_ID,
    min_redeem_points: asNonNegInt(row.min_redeem_points, 500),
    lyd_per_100_points: roundMoney(Number(row.lyd_per_100_points) || 5),
    points_per_10_lyd: asNonNegInt(row.points_per_10_lyd, 1),
    is_enabled: row.is_enabled !== false,
    updated_at: asTrimmedString(row.updated_at),
  }
}

function normalizeLedger(row: Record<string, unknown>): LoyaltyLedgerEntry {
  return {
    id: asTrimmedString(row.id),
    order_ref: asTrimmedString(row.order_ref),
    customer_name: asTrimmedString(row.customer_name),
    customer_phone: asTrimmedString(row.customer_phone),
    order_subtotal: roundMoney(Number(row.order_subtotal) || 0),
    points_earned: asNonNegInt(row.points_earned),
    points_redeemed: asNonNegInt(row.points_redeemed),
    discount_amount: roundMoney(Number(row.discount_amount) || 0),
    applied_code: asTrimmedString(row.applied_code),
    status:
      (String(row.status || 'approved') as LoyaltyLedgerStatus) || 'approved',
    created_at: asTrimmedString(row.created_at),
  }
}

function normalizeBalance(row: Record<string, unknown>): LoyaltyBalance {
  const phone = normalizePhone(
    asTrimmedString(row.phone) || asTrimmedString(row.customer_phone),
  )
  const points = asNonNegInt(
    row.points_balance ?? row.points ?? row.balance,
  )
  return {
    id: asTrimmedString(row.id) || phone,
    phone,
    customer_name:
      asTrimmedString(row.customer_name) ||
      asTrimmedString(row.customer_name_ar),
    points_balance: points,
    total_earned: asNonNegInt(row.total_earned, points),
    total_redeemed: asNonNegInt(row.total_redeemed),
    created_at: asTrimmedString(row.created_at) || asTrimmedString(row.updated_at),
    updated_at: asTrimmedString(row.updated_at),
  }
}

function toBalanceWrite(input: {
  phone: string
  customer_name: string
  points_balance: number
  total_earned: number
  total_redeemed: number
  updated_at: string
}): Record<string, unknown> {
  return {
    phone: input.phone,
    customer_name_ar: input.customer_name,
    points_balance: input.points_balance,
    total_earned: input.total_earned,
    total_redeemed: input.total_redeemed,
    updated_at: input.updated_at,
  }
}

function summarize(entries: LoyaltyLedgerEntry[]): CustomerPointsSummary[] {
  const map = new Map<string, CustomerPointsSummary>()
  for (const entry of entries) {
    const phone = normalizePhone(entry.customer_phone)
    if (!phone) continue
    if (entry.status === 'rejected') continue
    const key = phoneMatchKey(phone) || phone
    const prev = map.get(key) ?? {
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
    prev.net = Math.max(0, prev.earned - prev.redeemed)
    prev.orders += 1
    if (entry.customer_name) prev.customer_name = entry.customer_name
    if (entry.created_at > prev.last_at) prev.last_at = entry.created_at
    prev.phone = phone
    map.set(key, prev)
  }
  return Array.from(map.values()).sort((a, b) => b.net - a.net)
}

async function fetchLoyaltyRow(): Promise<LoyaltySettings> {
  const { data, error } = await supabase
    .from('loyalty_settings')
    .select('*')
    .eq('id', LOYALTY_ID)
    .maybeSingle()

  throwIfError(error, 'تعذر تحميل إعدادات الولاء')

  if (!data) {
    return {
      id: LOYALTY_ID,
      min_redeem_points: 500,
      lyd_per_100_points: 5,
      points_per_10_lyd: 1,
      is_enabled: true,
      updated_at: '',
    }
  }

  return normalizeSettings(data as Record<string, unknown>)
}

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  return withRetry(() => fetchLoyaltyRow())
}

export async function updateLoyaltySettings(
  patch: LoyaltySettingsUpdate,
): Promise<LoyaltySettings> {
  return withRetry(async () => {
    const payload = stripUndefined({
      id: LOYALTY_ID,
      min_redeem_points: asNonNegInt(patch.min_redeem_points, 0),
      lyd_per_100_points: roundMoney(
        Math.max(0, Number(patch.lyd_per_100_points) || 0),
      ),
      points_per_10_lyd: asNonNegInt(patch.points_per_10_lyd, 0),
      is_enabled: asBool(patch.is_enabled, true),
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('loyalty_settings')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single()

    assertWrittenRow(data, error, 'تعذر حفظ إعدادات الولاء')

    const { data: confirmed, error: confirmError } = await supabase
      .from('loyalty_settings')
      .select('*')
      .eq('id', LOYALTY_ID)
      .single()

    const row = assertWrittenRow(
      confirmed ?? data,
      confirmError,
      'تعذر التحقق من حفظ إعدادات الولاء',
    )
    return normalizeSettings(row as Record<string, unknown>)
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

async function listBalancesFromTable(): Promise<LoyaltyBalance[] | null> {
  const { data, error } = await supabase
    .from('loyalty_balances')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(500)

  if (isMissingTable(error)) return null
  throwIfError(error, 'تعذر تحميل أرصدة النقاط')
  return (data ?? []).map((row) =>
    normalizeBalance(row as Record<string, unknown>),
  )
}

async function findBalanceByPhone(
  phone: string,
): Promise<LoyaltyBalance | null> {
  const key = phoneMatchKey(phone)
  const { data, error } = await supabase
    .from('loyalty_balances')
    .select('*')
    .eq('phone', phone)
    .maybeSingle()

  if (isMissingTable(error)) return null
  if (!error && data) return normalizeBalance(data as Record<string, unknown>)

  const { data: rows, error: listError } = await supabase
    .from('loyalty_balances')
    .select('*')
    .limit(500)

  if (isMissingTable(listError)) return null
  throwIfError(listError ?? error, 'تعذر البحث عن رصيد النقاط')

  const match = (rows ?? []).find((row) => {
    const normalized = normalizeBalance(row as Record<string, unknown>)
    return (
      phonesMatch(normalized.phone, phone) ||
      phoneMatchKey(normalized.phone) === key
    )
  })
  return match ? normalizeBalance(match as Record<string, unknown>) : null
}

async function syncBalancesFromLedger(): Promise<LoyaltyBalance[] | null> {
  const existing = await listBalancesFromTable()
  if (existing === null) return null

  const entries = await listLoyaltyLedger(500)
  const summaries = summarize(entries)
  if (summaries.length === 0) return existing

  const stamp = nowIso()
  const missing = summaries.filter(
    (summary) =>
      !existing.some((row) => phonesMatch(row.phone, summary.phone)),
  )
  if (missing.length === 0) return existing

  const payload = missing.map((summary) =>
    toBalanceWrite({
      phone: summary.phone,
      customer_name: summary.customer_name,
      points_balance: summary.net,
      total_earned: summary.earned,
      total_redeemed: summary.redeemed,
      updated_at: stamp,
    }),
  )

  const { error } = await supabase
    .from('loyalty_balances')
    .upsert(payload, { onConflict: 'phone' })

  if (isMissingTable(error) || error) {
    return existing
  }
  return (await listBalancesFromTable()) ?? existing
}

function summariesFromBalances(
  balances: LoyaltyBalance[],
): CustomerPointsSummary[] {
  return balances
    .map((row) => ({
      phone: row.phone,
      customer_name: row.customer_name,
      earned: row.total_earned,
      redeemed: row.total_redeemed,
      net: row.points_balance,
      orders: 0,
      last_at: row.updated_at || row.created_at,
    }))
    .sort((a, b) => b.net - a.net)
}

export async function listCustomerPointsSummaries(): Promise<
  CustomerPointsSummary[]
> {
  const balances = await syncBalancesFromLedger()
  if (balances && balances.length > 0) {
    return summariesFromBalances(balances)
  }

  const entries = await listLoyaltyLedger(500)
  return summarize(entries)
}

export async function lookupLoyaltyByPhone(phoneRaw: string): Promise<{
  entries: LoyaltyLedgerEntry[]
  summary: CustomerPointsSummary | null
  balance: LoyaltyBalance | null
}> {
  const phone = normalizePhone(phoneRaw)
  if (!phone) throw new Error('أدخل رقم الهاتف')

  return withRetry(async () => {
    await syncBalancesFromLedger()
    const balance = await findBalanceByPhone(phone)

    const { data, error } = await supabase
      .from('loyalty_ledger')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)
    throwIfError(error, 'تعذر البحث في سجل الولاء')

    const all = (data ?? []).map((row) =>
      normalizeLedger(row as Record<string, unknown>),
    )
    const entries = all.filter((entry) =>
      phonesMatch(entry.customer_phone, phone),
    )
    const summaries = summarize(entries)
    const summaryFromLedger = summaries[0] ?? null

    const summary: CustomerPointsSummary | null = balance
      ? {
          phone: balance.phone,
          customer_name: balance.customer_name || summaryFromLedger?.customer_name || '',
          earned: balance.total_earned,
          redeemed: balance.total_redeemed,
          net: balance.points_balance,
          orders: summaryFromLedger?.orders ?? 0,
          last_at: balance.updated_at || summaryFromLedger?.last_at || '',
        }
      : summaryFromLedger

    return { entries, summary, balance }
  })
}

/**
 * Award or deduct loyalty points by phone.
 * Positive delta awards; negative deducts (balance floored at 0).
 */
export async function awardPointsByPhone(input: {
  phone: string
  customer_name?: string
  pointsDelta: number
  reason?: string
}): Promise<LoyaltyAwardResult> {
  const phone = normalizePhone(input.phone)
  if (!phone) throw new Error('أدخل رقم الهاتف')

  const delta = Math.trunc(Number(input.pointsDelta))
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('أدخل عدد نقاط صالحاً (موجب للإضافة أو سالب للخصم)')
  }

  const name = asTrimmedString(input.customer_name)
  const reason = asTrimmedString(input.reason)
  const stamp = nowIso()
  const ledgerId = createLocalId()
  const earned = delta > 0 ? delta : 0
  const redeemed = delta < 0 ? Math.abs(delta) : 0

  return withRetry(async () => {
    await syncBalancesFromLedger()
    const probe = await listBalancesFromTable()
    const balancesAvailable = probe !== null
    let current =
      probe?.find((row) => phonesMatch(row.phone, phone)) ?? null

    if (!current && balancesAvailable) {
      current = await findBalanceByPhone(phone)
    }

    let seededEarned = current?.total_earned ?? 0
    let seededRedeemed = current?.total_redeemed ?? 0
    let seededBalance = current?.points_balance ?? 0
    let seededName = current?.customer_name || ''

    if (!current) {
      const { data: ledgerData, error: ledgerReadError } = await supabase
        .from('loyalty_ledger')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500)
      throwIfError(ledgerReadError, 'تعذر قراءة سجل الولاء')
      const prior = (ledgerData ?? [])
        .map((row) => normalizeLedger(row as Record<string, unknown>))
        .filter((entry) => phonesMatch(entry.customer_phone, phone))
      const summary = summarize(prior)[0]
      if (summary) {
        seededEarned = summary.earned
        seededRedeemed = summary.redeemed
        seededBalance = summary.net
        seededName = summary.customer_name || seededName
      }
    }

    const nextEarned = seededEarned + earned
    const nextRedeemed = seededRedeemed + redeemed
    const nextBalance = Math.max(0, seededBalance + delta)
    const displayName = name || seededName

    const ledgerPayload = stripUndefined({
      id: ledgerId,
      order_ref: `ADJ-${Date.now()}`,
      customer_name: displayName,
      customer_phone: phone,
      order_subtotal: 0,
      points_earned: earned,
      points_redeemed: redeemed,
      discount_amount: 0,
      applied_code: reason || (delta > 0 ? 'إضافة يدوية' : 'خصم يدوي'),
      status: 'approved' as LoyaltyLedgerStatus,
      created_at: stamp,
    })

    const { data: ledgerRow, error: ledgerError } = await supabase
      .from('loyalty_ledger')
      .insert(ledgerPayload)
      .select('*')
      .single()

    const writtenLedger = assertWrittenRow(
      ledgerRow,
      ledgerError,
      'تعذر حفظ حركة النقاط في السجل',
    )

    let savedBalance: LoyaltyBalance | null = null

    if (balancesAvailable) {
      const balancePayload = toBalanceWrite({
        phone,
        customer_name: displayName,
        points_balance: nextBalance,
        total_earned: nextEarned,
        total_redeemed: nextRedeemed,
        updated_at: stamp,
      })

      const { data: balanceRow, error: balanceError } = await supabase
        .from('loyalty_balances')
        .upsert(balancePayload, { onConflict: 'phone' })
        .select('*')
        .single()

      if (isMissingTable(balanceError)) {
        savedBalance = null
      } else {
        savedBalance = normalizeBalance(
          assertWrittenRow(
            balanceRow,
            balanceError,
            'تعذر حفظ رصيد النقاط',
          ) as Record<string, unknown>,
        )
      }
    }

    return {
      phone: savedBalance?.phone || phone,
      customer_name: savedBalance?.customer_name || displayName,
      delta,
      points_balance: savedBalance?.points_balance ?? nextBalance,
      total_earned: savedBalance?.total_earned ?? nextEarned,
      total_redeemed: savedBalance?.total_redeemed ?? nextRedeemed,
      ledger_id: asTrimmedString(
        (writtenLedger as Record<string, unknown>).id,
        ledgerId,
      ),
    }
  })
}
