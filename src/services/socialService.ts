import { supabase } from '@/lib/supabase'
import type { SocialLink, SocialLinkInsert } from '@/types/database'
import {
  asBool,
  asNonNegInt,
  asTrimmedString,
  assertAffectedRows,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalize(row: Record<string, unknown>): SocialLink {
  return {
    id: asTrimmedString(row.id),
    platform: asTrimmedString(row.platform),
    label_ar: asTrimmedString(row.label_ar),
    label_en: asTrimmedString(row.label_en),
    value_or_url: asTrimmedString(row.value_or_url),
    is_active: row.is_active !== false,
    sort_order: asNonNegInt(row.sort_order),
    created_at: asTrimmedString(row.created_at),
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
    const payload = stripUndefined({
      platform: asTrimmedString(input.platform).toLowerCase() || 'other',
      label_ar: asTrimmedString(input.label_ar),
      label_en: asTrimmedString(input.label_en),
      value_or_url: asTrimmedString(input.value_or_url),
      is_active: input.is_active !== false,
      sort_order: asNonNegInt(input.sort_order),
      updated_at: nowIso(),
    })
    const { data, error } = await supabase
      .from('social_links')
      .insert(payload)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر إضافة الرابط')
    return normalize(row as Record<string, unknown>)
  })
}

export async function updateSocialLink(
  id: string,
  patch: Partial<SocialLinkInsert>,
): Promise<SocialLink> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { updated_at: nowIso() }
    if (patch.platform !== undefined) {
      next.platform = asTrimmedString(patch.platform).toLowerCase() || 'other'
    }
    if (patch.label_ar !== undefined) next.label_ar = asTrimmedString(patch.label_ar)
    if (patch.label_en !== undefined) next.label_en = asTrimmedString(patch.label_en)
    if (patch.value_or_url !== undefined) {
      next.value_or_url = asTrimmedString(patch.value_or_url)
    }
    if (patch.is_active !== undefined) next.is_active = asBool(patch.is_active, true)
    if (patch.sort_order !== undefined) {
      next.sort_order = asNonNegInt(patch.sort_order)
    }

    const { data, error } = await supabase
      .from('social_links')
      .update(stripUndefined(next))
      .eq('id', id)
      .select('*')
      .single()
    const row = assertWrittenRow(data, error, 'تعذر تحديث الرابط')
    return normalize(row as Record<string, unknown>)
  })
}

export async function deleteSocialLink(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('social_links')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف الرابط')
  })
}
