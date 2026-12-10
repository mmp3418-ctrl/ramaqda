import { supabase } from '@/lib/supabase'
import type { SocialLink, SocialLinkInsert } from '@/types/database'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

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
    throwIfError(error, 'تعذر تحميل روابط التواصل')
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
    throwIfError(error, 'تعذر إضافة الرابط')
    if (!data) throw new Error('تعذر إضافة الرابط — لم يُرجع الصف')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateSocialLink(
  id: string,
  patch: Partial<SocialLinkInsert>,
): Promise<SocialLink> {
  return withRetry(async () => {
    const next: Record<string, unknown> = {}
    if (patch.platform !== undefined) {
      next.platform = patch.platform.trim().toLowerCase() || 'other'
    }
    if (patch.label_ar !== undefined) next.label_ar = patch.label_ar.trim()
    if (patch.label_en !== undefined) next.label_en = patch.label_en.trim()
    if (patch.value_or_url !== undefined) {
      next.value_or_url = patch.value_or_url.trim()
    }
    if (patch.is_active !== undefined) next.is_active = Boolean(patch.is_active)
    if (patch.sort_order !== undefined) {
      next.sort_order = Math.max(0, Math.round(patch.sort_order || 0))
    }

    const { data, error } = await supabase
      .from('social_links')
      .update(next)
      .eq('id', id)
      .select('*')
      .single()
    throwIfError(error, 'تعذر تحديث الرابط')
    if (!data) throw new Error('تعذر تحديث الرابط — لم يُرجع الصف')
    return normalize(data as Record<string, unknown>)
  })
}

export async function deleteSocialLink(id: string): Promise<void> {
  return withRetry(async () => {
    const { error } = await supabase.from('social_links').delete().eq('id', id)
    throwIfError(error, 'تعذر حذف الرابط')
  })
}
