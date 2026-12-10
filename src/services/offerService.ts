import { supabase } from '@/lib/supabase'
import type { Offer, OfferInsert, OfferUpdate } from '@/types/database'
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

function normalize(row: Record<string, unknown>): Offer {
  return {
    id: asTrimmedString(row.id),
    title_ar: asTrimmedString(row.title_ar),
    title_en: asTrimmedString(row.title_en),
    subtitle_ar: asTrimmedString(row.subtitle_ar),
    subtitle_en: asTrimmedString(row.subtitle_en),
    badge_ar: asTrimmedString(row.badge_ar),
    badge_en: asTrimmedString(row.badge_en),
    image_url: asTrimmedString(row.image_url),
    discount_percent: roundMoney(Number(row.discount_percent) || 0),
    is_active: row.is_active !== false,
    created_at: asTrimmedString(row.created_at),
  }
}

export async function listOffers(): Promise<Offer[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('offers')
      .select('*')
      .order('created_at', { ascending: false })
    throwIfError(error, 'تعذر تحميل العروض')
    return (data ?? []).map((row) => normalize(row as Record<string, unknown>))
  })
}

export async function createOffer(input: OfferInsert): Promise<Offer> {
  return withRetry(async () => {
    const payload = stripUndefined({
      title_ar: asTrimmedString(input.title_ar),
      title_en: asTrimmedString(input.title_en),
      subtitle_ar: asTrimmedString(input.subtitle_ar),
      subtitle_en: asTrimmedString(input.subtitle_en),
      badge_ar: asTrimmedString(input.badge_ar),
      badge_en: asTrimmedString(input.badge_en),
      image_url: asTrimmedString(input.image_url),
      discount_percent: roundMoney(Math.max(0, Number(input.discount_percent) || 0)),
      is_active: input.is_active !== false,
      updated_at: nowIso(),
    })
    const { data, error } = await supabase
      .from('offers')
      .insert(payload)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر إنشاء العرض')
    return normalize(row as Record<string, unknown>)
  })
}

export async function updateOffer(id: string, patch: OfferUpdate): Promise<Offer> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { updated_at: nowIso() }
    if (patch.title_ar !== undefined) next.title_ar = asTrimmedString(patch.title_ar)
    if (patch.title_en !== undefined) next.title_en = asTrimmedString(patch.title_en)
    if (patch.subtitle_ar !== undefined) {
      next.subtitle_ar = asTrimmedString(patch.subtitle_ar)
    }
    if (patch.subtitle_en !== undefined) {
      next.subtitle_en = asTrimmedString(patch.subtitle_en)
    }
    if (patch.badge_ar !== undefined) next.badge_ar = asTrimmedString(patch.badge_ar)
    if (patch.badge_en !== undefined) next.badge_en = asTrimmedString(patch.badge_en)
    if (patch.image_url !== undefined) {
      next.image_url = asTrimmedString(patch.image_url)
    }
    if (patch.discount_percent !== undefined) {
      next.discount_percent = roundMoney(
        Math.max(0, Number(patch.discount_percent) || 0),
      )
    }
    if (patch.is_active !== undefined) next.is_active = asBool(patch.is_active, true)

    const { data, error } = await supabase
      .from('offers')
      .update(stripUndefined(next))
      .eq('id', id)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر تحديث العرض')
    return normalize(row as Record<string, unknown>)
  })
}

export async function deleteOffer(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('offers')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف العرض')
  })
}
