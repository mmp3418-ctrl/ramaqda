import {
  DEFAULT_SITE_NAME_AR,
  DEFAULT_WHATSAPP,
  MAINTENANCE_PRESETS,
  type SiteSettings,
  type SiteSettingsUpdate,
} from '@/types/database'

/** Rich default accessories copy for empty site_settings rows. */
export const RAMAQ_CONTENT_DEFAULTS: SiteSettingsUpdate = {
  site_name_ar: DEFAULT_SITE_NAME_AR,
  brand_name_ar: DEFAULT_SITE_NAME_AR,
  brand_name_en: 'RAMAQ',
  hero_badge_ar: 'إكسسوارات مختارة بعناية',
  hero_badge_en: 'Curated accessories',
  hero_title_ar: 'قطع تروي حكايتك',
  hero_title_en: 'Pieces that tell your story',
  hero_subtitle_ar:
    'اكتشفي مجموعة الرمق من القلائد والخواتم والأساور والأقراط — أناقة هادئة، تفاصيل دقيقة، وتسوّق سهل عبر واتساب.',
  hero_subtitle_en:
    'Discover RAMAQ necklaces, rings, bracelets, and earrings — quiet elegance, precise details, and easy WhatsApp shopping.',
  hero_image_url: '',
  about_title_ar: 'قصّة الرمق',
  about_title_en: 'The RAMAQ story',
  about_body_ar:
    'الرمق علامة ليبيّة تقدّم إكسسوارات مختارة بمعايير جودة واضحة: خامات موثوقة، تشطيب نظيف، وتصميم يدوم. نؤمن بأن كل قطعة يجب أن ترافق يومك بثقة وذوق، سواء كانت هدية أو إضافة أساسية لخزانتك.',
  about_body_en:
    'RAMAQ is a Libyan brand offering carefully chosen accessories with clear quality standards: reliable materials, clean finishing, and lasting design. Every piece should accompany your day with confidence and taste — as a gift or a wardrobe essential.',
  about_image_url: '',
  whatsapp_number: DEFAULT_WHATSAPP,
  contact_phone: DEFAULT_WHATSAPP,
  contact_email: '',
  contact_address_ar: 'ليبيا',
  contact_address_en: 'Libya',
  maintenance_mode: false,
  maintenance_status_type: 'maintenance',
  maintenance_title_ar: MAINTENANCE_PRESETS.maintenance.title_ar,
  maintenance_title_en: MAINTENANCE_PRESETS.maintenance.title_en,
  maintenance_message_ar: MAINTENANCE_PRESETS.maintenance.message_ar,
  maintenance_message_en: MAINTENANCE_PRESETS.maintenance.message_en,
}

export function isSiteContentEmpty(settings: SiteSettings): boolean {
  const heroEmpty =
    !settings.hero_title_ar.trim() &&
    !settings.hero_title_en.trim() &&
    !settings.hero_subtitle_ar.trim() &&
    !settings.hero_subtitle_en.trim()
  const aboutEmpty =
    !settings.about_title_ar.trim() &&
    !settings.about_title_en.trim() &&
    !settings.about_body_ar.trim() &&
    !settings.about_body_en.trim()
  return heroEmpty || aboutEmpty
}

export function withContentDefaults(settings: SiteSettings): SiteSettings {
  if (!isSiteContentEmpty(settings)) return settings
  return {
    ...settings,
    site_name_ar:
      settings.site_name_ar.trim() || RAMAQ_CONTENT_DEFAULTS.site_name_ar!,
    brand_name_ar:
      settings.brand_name_ar.trim() || RAMAQ_CONTENT_DEFAULTS.brand_name_ar!,
    brand_name_en:
      settings.brand_name_en.trim() || RAMAQ_CONTENT_DEFAULTS.brand_name_en!,
    hero_badge_ar: settings.hero_badge_ar.trim() || RAMAQ_CONTENT_DEFAULTS.hero_badge_ar!,
    hero_badge_en: settings.hero_badge_en.trim() || RAMAQ_CONTENT_DEFAULTS.hero_badge_en!,
    hero_title_ar: settings.hero_title_ar.trim() || RAMAQ_CONTENT_DEFAULTS.hero_title_ar!,
    hero_title_en: settings.hero_title_en.trim() || RAMAQ_CONTENT_DEFAULTS.hero_title_en!,
    hero_subtitle_ar:
      settings.hero_subtitle_ar.trim() || RAMAQ_CONTENT_DEFAULTS.hero_subtitle_ar!,
    hero_subtitle_en:
      settings.hero_subtitle_en.trim() || RAMAQ_CONTENT_DEFAULTS.hero_subtitle_en!,
    about_title_ar: settings.about_title_ar.trim() || RAMAQ_CONTENT_DEFAULTS.about_title_ar!,
    about_title_en: settings.about_title_en.trim() || RAMAQ_CONTENT_DEFAULTS.about_title_en!,
    about_body_ar: settings.about_body_ar.trim() || RAMAQ_CONTENT_DEFAULTS.about_body_ar!,
    about_body_en: settings.about_body_en.trim() || RAMAQ_CONTENT_DEFAULTS.about_body_en!,
    whatsapp_number:
      settings.whatsapp_number.trim() || RAMAQ_CONTENT_DEFAULTS.whatsapp_number!,
    contact_phone:
      settings.contact_phone.trim() || RAMAQ_CONTENT_DEFAULTS.contact_phone!,
    contact_address_ar:
      settings.contact_address_ar.trim() || RAMAQ_CONTENT_DEFAULTS.contact_address_ar!,
    contact_address_en:
      settings.contact_address_en.trim() || RAMAQ_CONTENT_DEFAULTS.contact_address_en!,
  }
}
