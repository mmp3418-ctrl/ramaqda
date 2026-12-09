import { supabase } from '@/lib/supabase'
import type { Offer, OfferInsert, OfferUpdate } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { withRetry } from '@/utils/retry'

function asError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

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
    if (error) throw asError(error, 'Failed to load offers')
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
    if (error) throw asError(error, 'Failed to create offer')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateOffer(id: string, patch: OfferUpdate): Promise<Offer> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { ...patch }
    if (typeof patch.discount_percent === 'number') {
      next.discount_percent = roundMoney(Math.max(0, patch.discount_percent))
    }
    const { data, error } = await supabase
      .from('offers')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to update offer')
    return normalize(data as Record<string, unknown>)
  })
}

export async function deleteOffer(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('offers').delete().eq('id', id)
    if (error) throw asError(error, 'Failed to delete offer')
  })
}
