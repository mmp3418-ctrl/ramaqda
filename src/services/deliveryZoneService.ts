import type {
  LibyaDeliveryZone,
  LibyaDeliveryZoneInsert,
  LibyaDeliveryZoneUpdate,
} from '@/types/database'
import { roundMoney } from '@/utils/money'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'
import { supabase } from '@/lib/supabase'

function normalizeZone(row: Record<string, unknown>): LibyaDeliveryZone {
  return {
    id: String(row.id ?? ''),
    zone_key: String(row.zone_key ?? ''),
    region_ar: String(row.region_ar ?? ''),
    region_en: String(row.region_en ?? ''),
    city_ar: String(row.city_ar ?? ''),
    city_en: String(row.city_en ?? ''),
    delivery_fee: roundMoney(Number(row.delivery_fee) || 0),
    is_active: row.is_active !== false,
    sort_order: Math.round(Number(row.sort_order) || 0),
    updated_at: String(row.updated_at ?? ''),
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
      updated_at: new Date().toISOString(),
    }

    if (patch.delivery_fee !== undefined) {
      payload.delivery_fee = roundMoney(Math.max(0, Number(patch.delivery_fee) || 0))
    }
    if (patch.is_active !== undefined) {
      payload.is_active = Boolean(patch.is_active)
    }
    if (patch.city_ar !== undefined) payload.city_ar = String(patch.city_ar).trim()
    if (patch.city_en !== undefined) payload.city_en = String(patch.city_en).trim()
    if (patch.region_ar !== undefined) {
      payload.region_ar = String(patch.region_ar).trim()
    }
    if (patch.region_en !== undefined) {
      payload.region_en = String(patch.region_en).trim()
    }
    if (patch.sort_order !== undefined) {
      payload.sort_order = Math.max(0, Math.round(Number(patch.sort_order) || 0))
    }

    const { data, error } = await supabase
      .from('libya_delivery_zones')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single()

    throwIfError(error, 'تعذر تحديث منطقة التوصيل')
    if (!data) throw new Error('تعذر تحديث منطقة التوصيل — لم يُرجع الصف')
    return normalizeZone(data as Record<string, unknown>)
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
      String(input.zone_key || '').trim() ||
      slugifyZoneKey(input.city_en || input.city_ar)

    const payload = {
      zone_key: zoneKey,
      region_ar: String(input.region_ar).trim(),
      region_en: String(input.region_en).trim(),
      city_ar: String(input.city_ar).trim(),
      city_en: String(input.city_en).trim(),
      delivery_fee: roundMoney(Math.max(0, Number(input.delivery_fee) || 0)),
      is_active: input.is_active !== false,
      sort_order: Math.max(0, Math.round(Number(input.sort_order) || 0)),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('libya_delivery_zones')
      .insert(payload)
      .select('*')
      .single()

    throwIfError(error, 'تعذر إضافة المدينة')
    if (!data) throw new Error('تعذر إضافة المدينة — لم يُرجع الصف')
    return normalizeZone(data as Record<string, unknown>)
  })
}
