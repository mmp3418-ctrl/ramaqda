import { RAMAQ_CONTENT_DEFAULTS } from '@/data/siteDefaults'
import { supabase } from '@/lib/supabase'
import {
  DEFAULT_SITE_NAME_AR,
  DEFAULT_WHATSAPP,
  MAINTENANCE_PRESETS,
  type MaintenanceStatusType,
  type SiteSettings,
  type SiteSettingsUpdate,
} from '@/types/database'
import {
  asBool,
  asTrimmedString,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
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

function normalizeSiteNameAr(raw: unknown, brandFallback?: unknown): string {
  let value = asTrimmedString(raw)
  if (!value) value = asTrimmedString(brandFallback)
  if (!value || value === 'الالرمق') return DEFAULT_SITE_NAME_AR
  return value
}

function normalize(row: Record<string, unknown>): SiteSettings {
  const status = normalizeStatusType(row.maintenance_status_type)
  const preset = MAINTENANCE_PRESETS[status]
  const siteNameAr = normalizeSiteNameAr(row.site_name_ar, row.brand_name_ar)
  return {
    id: Number(row.id) || SETTINGS_ID,
    site_name_ar: siteNameAr,
    brand_name_ar: asTrimmedString(row.brand_name_ar, siteNameAr),
    brand_name_en: asTrimmedString(row.brand_name_en, 'RAMAQ'),
    hero_badge_ar: asTrimmedString(row.hero_badge_ar),
    hero_badge_en: asTrimmedString(row.hero_badge_en),
    hero_title_ar: asTrimmedString(row.hero_title_ar),
    hero_title_en: asTrimmedString(row.hero_title_en),
    hero_subtitle_ar: asTrimmedString(row.hero_subtitle_ar),
    hero_subtitle_en: asTrimmedString(row.hero_subtitle_en),
    hero_image_url: asTrimmedString(row.hero_image_url),
    about_title_ar: asTrimmedString(row.about_title_ar),
    about_title_en: asTrimmedString(row.about_title_en),
    about_body_ar: asTrimmedString(row.about_body_ar),
    about_body_en: asTrimmedString(row.about_body_en),
    about_image_url: asTrimmedString(row.about_image_url),
    whatsapp_number: asTrimmedString(row.whatsapp_number, DEFAULT_WHATSAPP),
    contact_phone: asTrimmedString(row.contact_phone, DEFAULT_WHATSAPP),
    contact_email: asTrimmedString(row.contact_email),
    contact_address_ar: asTrimmedString(row.contact_address_ar),
    contact_address_en: asTrimmedString(row.contact_address_en),
    maintenance_mode: asBool(row.maintenance_mode, false),
    maintenance_status_type: status,
    maintenance_title_ar: asTrimmedString(
      row.maintenance_title_ar,
      preset.title_ar,
    ),
    maintenance_title_en: asTrimmedString(
      row.maintenance_title_en,
      preset.title_en,
    ),
    maintenance_message_ar: asTrimmedString(
      row.maintenance_message_ar,
      preset.message_ar,
    ),
    maintenance_message_en: asTrimmedString(
      row.maintenance_message_en,
      preset.message_en,
    ),
    updated_at: asTrimmedString(row.updated_at),
  }
}

function toWritablePayload(settings: SiteSettings | SiteSettingsUpdate) {
  const siteNameAr = normalizeSiteNameAr(
    settings.site_name_ar,
    settings.brand_name_ar,
  )
  return {
    site_name_ar: siteNameAr,
    brand_name_ar: asTrimmedString(settings.brand_name_ar, siteNameAr),
    brand_name_en: asTrimmedString(settings.brand_name_en, 'RAMAQ'),
    hero_badge_ar: asTrimmedString(settings.hero_badge_ar),
    hero_badge_en: asTrimmedString(settings.hero_badge_en),
    hero_title_ar: asTrimmedString(settings.hero_title_ar),
    hero_title_en: asTrimmedString(settings.hero_title_en),
    hero_subtitle_ar: asTrimmedString(settings.hero_subtitle_ar),
    hero_subtitle_en: asTrimmedString(settings.hero_subtitle_en),
    hero_image_url: asTrimmedString(settings.hero_image_url),
    about_title_ar: asTrimmedString(settings.about_title_ar),
    about_title_en: asTrimmedString(settings.about_title_en),
    about_body_ar: asTrimmedString(settings.about_body_ar),
    about_body_en: asTrimmedString(settings.about_body_en),
    about_image_url: asTrimmedString(settings.about_image_url),
    whatsapp_number: asTrimmedString(
      settings.whatsapp_number,
      DEFAULT_WHATSAPP,
    ),
    contact_phone: asTrimmedString(settings.contact_phone, DEFAULT_WHATSAPP),
    contact_email: asTrimmedString(settings.contact_email),
    contact_address_ar: asTrimmedString(settings.contact_address_ar),
    contact_address_en: asTrimmedString(settings.contact_address_en),
    maintenance_mode: asBool(settings.maintenance_mode, false),
    maintenance_status_type: normalizeStatusType(
      settings.maintenance_status_type ?? 'maintenance',
    ),
    maintenance_title_ar: asTrimmedString(settings.maintenance_title_ar),
    maintenance_title_en: asTrimmedString(settings.maintenance_title_en),
    maintenance_message_ar: asTrimmedString(settings.maintenance_message_ar),
    maintenance_message_en: asTrimmedString(settings.maintenance_message_en),
  }
}

async function fetchSettingsRow(): Promise<SiteSettings> {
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
}

export async function getSiteSettings(): Promise<SiteSettings> {
  return withRetry(() => fetchSettingsRow())
}

/**
 * Always upserts row id=1 so settings are created/updated cleanly.
 * Partial patches are merged with the current row first.
 * Confirms by re-reading the row after write.
 */
export async function updateSiteSettings(
  patch: SiteSettingsUpdate,
): Promise<SiteSettings> {
  return withRetry(async () => {
    const current = await fetchSettingsRow()
    const merged = toWritablePayload({
      ...current,
      ...patch,
    })

    const payload = stripUndefined({
      id: SETTINGS_ID,
      ...merged,
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('site_settings')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single()

    assertWrittenRow(data, error, 'تعذر حفظ إعدادات الموقع')

    const { data: confirmed, error: confirmError } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', SETTINGS_ID)
      .single()

    const row = assertWrittenRow(
      confirmed ?? data,
      confirmError,
      'تعذر التحقق من حفظ إعدادات الموقع',
    )
    return normalize(row as Record<string, unknown>)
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
