import { supabase } from '@/lib/supabase'
import type { SocialLink, SocialLinkInsert } from '@/types/database'
import { withRetry } from '@/utils/retry'

function asError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

function normalize(row: Record<string, unknown>): SocialLink {
  return {
    id: String(row.id ?? ''),
    platform: String(row.platform ?? ''),
    label_ar: String(row.label_ar ?? ''),
    label_en: String(row.label_en ?? ''),
    value_or_url: String(row.value_or_url ?? ''),
    is_active: row.is_active !== false,
    sort_order: Math.round(Number(row.sort_order) || 0),
    created_at: String(row.created_at ?? ''),
  }
}

export async function listSocialLinks(): Promise<SocialLink[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('social_links')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    if (error) throw asError(error, 'Failed to load social links')
    return (data ?? []).map((row) => normalize(row as Record<string, unknown>))
  })
}

export async function createSocialLink(
  input: SocialLinkInsert,
): Promise<SocialLink> {
  return withRetry(async () => {
    const payload = {
      platform: input.platform.trim().toLowerCase() || 'other',
      label_ar: input.label_ar.trim(),
      label_en: input.label_en.trim(),
      value_or_url: input.value_or_url.trim(),
      is_active: input.is_active !== false,
      sort_order: Math.max(0, Math.round(input.sort_order || 0)),
    }
    const { data, error } = await supabase
      .from('social_links')
      .insert(payload)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to create social link')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateSocialLink(
  id: string,
  patch: Partial<SocialLinkInsert>,
): Promise<SocialLink> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { ...patch }
    if (typeof patch.platform === 'string') {
      next.platform = patch.platform.trim().toLowerCase()
    }
    const { data, error } = await supabase
      .from('social_links')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw asError(error, 'Failed to update social link')
    return normalize(data as Record<string, unknown>)
  })
}

export async function deleteSocialLink(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('social_links').delete().eq('id', id)
    if (error) throw asError(error, 'Failed to delete social link')
  })
}
