import { supabase } from '@/lib/supabase'
import {
  DEFAULT_WHATSAPP,
  MAINTENANCE_PRESETS,
  type MaintenanceStatusType,
  type SiteSettings,
  type SiteSettingsUpdate,
} from '@/types/database'
import { withRetry } from '@/utils/retry'

const SETTINGS_ID = 1

function normalizeStatusType(raw: unknown): MaintenanceStatusType {
  const value = String(raw ?? 'maintenance').toLowerCase()
  if (value === 'development' || value === 'dev' || value === 'under_development') {
    return 'development'
  }
  if (value === 'custom') return 'custom'
  return 'maintenance'
}

function normalize(row: Record<string, unknown>): SiteSettings {
  const status = normalizeStatusType(row.maintenance_status_type)
  const preset = MAINTENANCE_PRESETS[status]
  return {
    id: Number(row.id) || 1,
    brand_name_ar: String(row.brand_name_ar ?? 'رمق'),
    brand_name_en: String(row.brand_name_en ?? 'RAMAQ'),
    hero_badge_ar: String(row.hero_badge_ar ?? ''),
    hero_badge_en: String(row.hero_badge_en ?? ''),
    hero_title_ar: String(row.hero_title_ar ?? ''),
    hero_title_en: String(row.hero_title_en ?? ''),
    hero_subtitle_ar: String(row.hero_subtitle_ar ?? ''),
    hero_subtitle_en: String(row.hero_subtitle_en ?? ''),
    hero_image_url: String(row.hero_image_url ?? ''),
    about_title_ar: String(row.about_title_ar ?? ''),
    about_title_en: String(row.about_title_en ?? ''),
    about_body_ar: String(row.about_body_ar ?? ''),
    about_body_en: String(row.about_body_en ?? ''),
    about_image_url: String(row.about_image_url ?? ''),
    whatsapp_number: String(row.whatsapp_number ?? DEFAULT_WHATSAPP),
    contact_phone: String(row.contact_phone ?? DEFAULT_WHATSAPP),
    contact_email: String(row.contact_email ?? ''),
    contact_address_ar: String(row.contact_address_ar ?? ''),
    contact_address_en: String(row.contact_address_en ?? ''),
    maintenance_mode: Boolean(row.maintenance_mode),
    maintenance_status_type: status,
    maintenance_title_ar: String(row.maintenance_title_ar ?? preset.title_ar),
    maintenance_title_en: String(row.maintenance_title_en ?? preset.title_en),
    maintenance_message_ar: String(
      row.maintenance_message_ar ?? preset.message_ar,
    ),
    maintenance_message_en: String(
      row.maintenance_message_en ?? preset.message_en,
    ),
    updated_at: String(row.updated_at ?? ''),
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', SETTINGS_ID)
      .single()
    if (error) throw new Error(error.message || 'Failed to load site settings')
    return normalize(data as Record<string, unknown>)
  })
}

export async function updateSiteSettings(
  patch: SiteSettingsUpdate,
): Promise<SiteSettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('site_settings')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', SETTINGS_ID)
      .select('*')
      .single()
    if (error) throw new Error(error.message || 'Failed to update site settings')
    return normalize(data as Record<string, unknown>)
  })
}
