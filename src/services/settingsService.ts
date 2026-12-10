import { RAMAQ_CONTENT_DEFAULTS } from '@/data/siteDefaults'
import { supabase } from '@/lib/supabase'
import {
  DEFAULT_WHATSAPP,
  MAINTENANCE_PRESETS,
  type MaintenanceStatusType,
  type SiteSettings,
  type SiteSettingsUpdate,
} from '@/types/database'
import { throwIfError } from '@/utils/supabaseError'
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

function toWritablePayload(settings: SiteSettings | SiteSettingsUpdate) {
  return {
    brand_name_ar: String(settings.brand_name_ar ?? ''),
    brand_name_en: String(settings.brand_name_en ?? ''),
    hero_badge_ar: String(settings.hero_badge_ar ?? ''),
    hero_badge_en: String(settings.hero_badge_en ?? ''),
    hero_title_ar: String(settings.hero_title_ar ?? ''),
    hero_title_en: String(settings.hero_title_en ?? ''),
    hero_subtitle_ar: String(settings.hero_subtitle_ar ?? ''),
    hero_subtitle_en: String(settings.hero_subtitle_en ?? ''),
    hero_image_url: String(settings.hero_image_url ?? ''),
    about_title_ar: String(settings.about_title_ar ?? ''),
    about_title_en: String(settings.about_title_en ?? ''),
    about_body_ar: String(settings.about_body_ar ?? ''),
    about_body_en: String(settings.about_body_en ?? ''),
    about_image_url: String(settings.about_image_url ?? ''),
    whatsapp_number: String(settings.whatsapp_number ?? DEFAULT_WHATSAPP),
    contact_phone: String(settings.contact_phone ?? DEFAULT_WHATSAPP),
    contact_email: String(settings.contact_email ?? ''),
    contact_address_ar: String(settings.contact_address_ar ?? ''),
    contact_address_en: String(settings.contact_address_en ?? ''),
    maintenance_mode: Boolean(settings.maintenance_mode),
    maintenance_status_type: normalizeStatusType(
      settings.maintenance_status_type ?? 'maintenance',
    ),
    maintenance_title_ar: String(settings.maintenance_title_ar ?? ''),
    maintenance_title_en: String(settings.maintenance_title_en ?? ''),
    maintenance_message_ar: String(settings.maintenance_message_ar ?? ''),
    maintenance_message_en: String(settings.maintenance_message_en ?? ''),
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', SETTINGS_ID)
      .maybeSingle()

    throwIfError(error, 'تعذر تحميل إعدادات الموقع')

    if (!data) {
      return normalize({
        id: SETTINGS_ID,
        ...RAMAQ_CONTENT_DEFAULTS,
        updated_at: '',
      })
    }

    return normalize(data as Record<string, unknown>)
  })
}

/**
 * Always upserts row id=1 so settings are created/updated cleanly.
 * Partial patches are merged with the current row first.
 */
export async function updateSiteSettings(
  patch: SiteSettingsUpdate,
): Promise<SiteSettings> {
  return withRetry(async () => {
    const current = await getSiteSettings()
    const merged = toWritablePayload({
      ...current,
      ...patch,
    })

    const { data, error } = await supabase
      .from('site_settings')
      .upsert(
        {
          id: SETTINGS_ID,
          ...merged,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single()

    throwIfError(error, 'تعذر حفظ إعدادات الموقع')
    if (!data) throw new Error('تعذر حفظ إعدادات الموقع — لم يُرجع الصف')
    return normalize(data as Record<string, unknown>)
  })
}

/** One-click publish of rich default RAMAQ intro/about copy. */
export async function publishDefaultSiteContent(): Promise<SiteSettings> {
  const current = await getSiteSettings()
  return updateSiteSettings({
    ...RAMAQ_CONTENT_DEFAULTS,
    whatsapp_number: current.whatsapp_number || DEFAULT_WHATSAPP,
    contact_phone: current.contact_phone || DEFAULT_WHATSAPP,
    maintenance_mode: current.maintenance_mode,
    maintenance_status_type: current.maintenance_status_type,
    maintenance_title_ar:
      current.maintenance_title_ar || RAMAQ_CONTENT_DEFAULTS.maintenance_title_ar,
    maintenance_title_en:
      current.maintenance_title_en || RAMAQ_CONTENT_DEFAULTS.maintenance_title_en,
    maintenance_message_ar:
      current.maintenance_message_ar ||
      RAMAQ_CONTENT_DEFAULTS.maintenance_message_ar,
    maintenance_message_en:
      current.maintenance_message_en ||
      RAMAQ_CONTENT_DEFAULTS.maintenance_message_en,
  })
}
