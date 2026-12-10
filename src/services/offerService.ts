import { supabase } from '@/lib/supabase'
import type { Offer, OfferInsert, OfferUpdate } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalize(row: Record<string, unknown>): Offer {
  return {
    id: String(row.id ?? ''),
    title_ar: String(row.title_ar ?? ''),
    title_en: String(row.title_en ?? ''),
    subtitle_ar: String(row.subtitle_ar ?? ''),
    subtitle_en: String(row.subtitle_en ?? ''),
    badge_ar: String(row.badge_ar ?? ''),
    badge_en: String(row.badge_en ?? ''),
    image_url: String(row.image_url ?? ''),
    discount_percent: roundMoney(Number(row.discount_percent) || 0),
    is_active: row.is_active !== false,
    created_at: String(row.created_at ?? ''),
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
    const payload = {
      title_ar: input.title_ar.trim(),
      title_en: input.title_en.trim(),
      subtitle_ar: input.subtitle_ar.trim(),
      subtitle_en: input.subtitle_en.trim(),
      badge_ar: input.badge_ar.trim(),
      badge_en: input.badge_en.trim(),
      image_url: input.image_url?.trim() || '',
      discount_percent: roundMoney(Math.max(0, input.discount_percent || 0)),
      is_active: input.is_active !== false,
    }
    const { data, error } = await supabase
      .from('offers')
      .insert(payload)
      .select('*')
      .single()
    throwIfError(error, 'تعذر إنشاء العرض')
    if (!data) throw new Error('تعذر إنشاء العرض — لم يُرجع الصف')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateOffer(id: string, patch: OfferUpdate): Promise<Offer> {
  return withRetry(async () => {
    const next: Record<string, unknown> = {}
    if (patch.title_ar !== undefined) next.title_ar = patch.title_ar.trim()
    if (patch.title_en !== undefined) next.title_en = patch.title_en.trim()
    if (patch.subtitle_ar !== undefined) next.subtitle_ar = patch.subtitle_ar.trim()
    if (patch.subtitle_en !== undefined) next.subtitle_en = patch.subtitle_en.trim()
    if (patch.badge_ar !== undefined) next.badge_ar = patch.badge_ar.trim()
    if (patch.badge_en !== undefined) next.badge_en = patch.badge_en.trim()
    if (patch.image_url !== undefined) next.image_url = patch.image_url.trim()
    if (patch.discount_percent !== undefined) {
      next.discount_percent = roundMoney(Math.max(0, patch.discount_percent))
    }
    if (patch.is_active !== undefined) next.is_active = Boolean(patch.is_active)

    const { data, error } = await supabase
      .from('offers')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    throwIfError(error, 'تعذر تحديث العرض')
    if (!data) throw new Error('تعذر تحديث العرض — لم يُرجع الصف')
    return normalize(data as Record<string, unknown>)
  })
}

export async function deleteOffer(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('offers').delete().eq('id', id)
    throwIfError(error, 'تعذر حذف العرض')
  })
}
