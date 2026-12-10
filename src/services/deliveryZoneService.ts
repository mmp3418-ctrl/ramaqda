import type {
  LibyaDeliveryZone,
  LibyaDeliveryZoneInsert,
  LibyaDeliveryZoneUpdate,
} from '@/types/database'
import { roundMoney } from '@/utils/money'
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
import { supabase } from '@/lib/supabase'

function normalizeZone(row: Record<string, unknown>): LibyaDeliveryZone {
  return {
    id: asTrimmedString(row.id),
    zone_key: asTrimmedString(row.zone_key),
    region_ar: asTrimmedString(row.region_ar),
    region_en: asTrimmedString(row.region_en),
    city_ar: asTrimmedString(row.city_ar),
    city_en: asTrimmedString(row.city_en),
    delivery_fee: roundMoney(Number(row.delivery_fee) || 0),
    is_active: row.is_active !== false,
    sort_order: asNonNegInt(row.sort_order),
    updated_at: asTrimmedString(row.updated_at),
  }
}

function slugifyZoneKey(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48)
  return base || `zone_${Date.now()}`
}

export async function listDeliveryZones(): Promise<LibyaDeliveryZone[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('libya_delivery_zones')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('city_ar', { ascending: true })
    throwIfError(error, 'تعذر تحميل مناطق التوصيل')
    return (data ?? []).map((row) =>
      normalizeZone(row as Record<string, unknown>),
    )
  })
}

export async function updateDeliveryZone(
  id: string,
  patch: LibyaDeliveryZoneUpdate,
): Promise<LibyaDeliveryZone> {
  return withRetry(async () => {
    const payload: Record<string, unknown> = {
      updated_at: nowIso(),
    }

    if (patch.delivery_fee !== undefined) {
      payload.delivery_fee = roundMoney(
        Math.max(0, Number(patch.delivery_fee) || 0),
      )
    }
    if (patch.is_active !== undefined) {
      payload.is_active = asBool(patch.is_active, true)
    }
    if (patch.city_ar !== undefined) payload.city_ar = asTrimmedString(patch.city_ar)
    if (patch.city_en !== undefined) payload.city_en = asTrimmedString(patch.city_en)
    if (patch.region_ar !== undefined) {
      payload.region_ar = asTrimmedString(patch.region_ar)
    }
    if (patch.region_en !== undefined) {
      payload.region_en = asTrimmedString(patch.region_en)
    }
    if (patch.sort_order !== undefined) {
      payload.sort_order = asNonNegInt(patch.sort_order)
    }

    const { data, error } = await supabase
      .from('libya_delivery_zones')
      .update(stripUndefined(payload))
      .eq('id', id)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر تحديث منطقة التوصيل')

    const { data: confirmed, error: confirmError } = await supabase
      .from('libya_delivery_zones')
      .select('*')
      .eq('id', id)
      .single()

    const verified = assertWrittenRow(
      confirmed ?? row,
      confirmError,
      'تعذر التحقق من تحديث منطقة التوصيل',
    )
    return normalizeZone(verified as Record<string, unknown>)
  })
}

export async function bulkUpdateDeliveryFees(
  updates: Array<{ id: string; delivery_fee: number; is_active?: boolean }>,
): Promise<LibyaDeliveryZone[]> {
  const results: LibyaDeliveryZone[] = []
  for (const row of updates) {
    const patch: LibyaDeliveryZoneUpdate = {
      delivery_fee: row.delivery_fee,
    }
    if (row.is_active !== undefined) patch.is_active = row.is_active
    results.push(await updateDeliveryZone(row.id, patch))
  }
  return results
}

export async function createDeliveryZone(
  input: LibyaDeliveryZoneInsert,
): Promise<LibyaDeliveryZone> {
  return withRetry(async () => {
    const zoneKey =
      asTrimmedString(input.zone_key) ||
      slugifyZoneKey(input.city_en || input.city_ar)

    const payload = stripUndefined({
      zone_key: zoneKey,
      region_ar: asTrimmedString(input.region_ar),
      region_en: asTrimmedString(input.region_en),
      city_ar: asTrimmedString(input.city_ar),
      city_en: asTrimmedString(input.city_en),
      delivery_fee: roundMoney(Math.max(0, Number(input.delivery_fee) || 0)),
      is_active: input.is_active !== false,
      sort_order: asNonNegInt(input.sort_order),
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('libya_delivery_zones')
      .insert(payload)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر إضافة المدينة')
    return normalizeZone(row as Record<string, unknown>)
  })
}
