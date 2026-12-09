export type Locale = 'ar' | 'en'
export type ThemeMode = 'light' | 'dark'

export interface SiteSettings {
  id: number
  brand_name_ar: string
  brand_name_en: string
  hero_badge_ar: string
  hero_badge_en: string
  hero_title_ar: string
  hero_title_en: string
  hero_subtitle_ar: string
  hero_subtitle_en: string
  hero_image_url: string
  about_title_ar: string
  about_title_en: string
  about_body_ar: string
  about_body_en: string
  about_image_url: string
  whatsapp_number: string
  contact_phone: string
  contact_email: string
  contact_address_ar: string
  contact_address_en: string
  updated_at: string
}

export type SiteSettingsUpdate = Omit<SiteSettings, 'id' | 'updated_at'>

export interface Product {
  id: string
  sku: string
  name_ar: string
  name_en: string
  description_ar: string
  description_en: string
  category_ar: string
  category_en: string
  /** LYD major units (exact decimal). */
  price: number
  old_price: number | null
  stock: number
  image_url: string
  is_featured: boolean
  is_offer: boolean
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type ProductInsert = Omit<Product, 'id' | 'created_at' | 'updated_at'> & {
  id?: string
}

export type ProductUpdate = Partial<Omit<Product, 'id' | 'created_at' | 'updated_at'>>

export interface Offer {
  id: string
  title_ar: string
  title_en: string
  subtitle_ar: string
  subtitle_en: string
  badge_ar: string
  badge_en: string
  image_url: string
  discount_percent: number
  is_active: boolean
  created_at: string
}

export type OfferInsert = Omit<Offer, 'id' | 'created_at'> & { id?: string }
export type OfferUpdate = Partial<Omit<Offer, 'id' | 'created_at'>>

export interface SocialLink {
  id: string
  platform: string
  label_ar: string
  label_en: string
  value_or_url: string
  is_active: boolean
  sort_order: number
  created_at: string
}

export type SocialLinkInsert = Omit<SocialLink, 'id' | 'created_at'> & {
  id?: string
}

export type DiscountType = 'percent' | 'fixed'

export interface DiscountCode {
  id: string
  code: string
  discount_type: DiscountType
  discount_value: number
  min_order_amount: number
  is_published: boolean
  is_active: boolean
  expires_at: string | null
  created_at: string
}

export type DiscountCodeInsert = Omit<DiscountCode, 'id' | 'created_at'> & {
  id?: string
}

export interface LoyaltySettings {
  id: number
  min_redeem_points: number
  lyd_per_100_points: number
  points_per_10_lyd: number
  is_enabled: boolean
  updated_at: string
}

export type LoyaltySettingsUpdate = Omit<LoyaltySettings, 'id' | 'updated_at'>

export type LoyaltyLedgerStatus = 'pending' | 'approved' | 'rejected'

export interface LoyaltyLedgerEntry {
  id: string
  order_ref: string
  customer_name: string
  customer_phone: string
  order_subtotal: number
  points_earned: number
  points_redeemed: number
  discount_amount: number
  applied_code: string
  status: LoyaltyLedgerStatus
  created_at: string
}

export const DEFAULT_WHATSAPP = '0910594676'
export const DEFAULT_FACEBOOK =
  'https://www.facebook.com/share/1EEbhbyPF6/'
export const DEFAULT_TIKTOK =
  'https://www.tiktok.com/@ramaq.shop?_r=1&_t=ZS-9C5dLPhY1vY'
