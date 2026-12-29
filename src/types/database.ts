export type Locale = 'ar' | 'en'
export type ThemeMode = 'light' | 'dark'

export type MaintenanceStatusType = 'maintenance' | 'development' | 'custom'

export const DEFAULT_SITE_NAME_AR = 'الرمق'

export interface SiteSettings {
  id: number
  /** Arabic storefront / dashboard site name (editable). */
  site_name_ar: string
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
  maintenance_mode: boolean
  maintenance_status_type: MaintenanceStatusType
  maintenance_title_ar: string
  maintenance_title_en: string
  maintenance_message_ar: string
  maintenance_message_en: string
  updated_at: string
}

export type SiteSettingsUpdate = Partial<Omit<SiteSettings, 'id' | 'updated_at'>>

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
  /** Percent off (0–100). */
  discount_percent: number
  /** Fixed LYD discount amount. */
  discount_amount: number
  stock: number
  image_url: string
  is_featured: boolean
  is_offer: boolean
  is_active: boolean
  /** When true the storefront shows the product as unavailable. */
  is_out_of_stock: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type ProductInsert = Omit<Product, 'id' | 'created_at' | 'updated_at'> & {
  id?: string
}

export type ProductUpdate = Partial<Omit<Product, 'id' | 'created_at' | 'updated_at'>>

export interface Category {
  id: string
  name_ar: string
  name_en: string
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type CategoryInsert = {
  name_ar: string
  name_en?: string
  is_active?: boolean
  sort_order?: number
}

export type CategoryUpdate = Partial<
  Pick<Category, 'name_ar' | 'name_en' | 'is_active' | 'sort_order'>
>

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

export type DiscountBadgeState = 'available' | 'used_or_expired' | 'unpublished'

export interface DiscountCode {
  id: string
  code: string
  discount_type: DiscountType
  discount_value: number
  min_order_amount: number
  is_published: boolean
  is_active: boolean
  expires_at: string | null
  is_used: boolean
  used_at: string | null
  used_by_phone: string
  created_at: string
}

export type DiscountCodeInsert = Omit<
  DiscountCode,
  'id' | 'created_at' | 'is_used' | 'used_at' | 'used_by_phone'
> & {
  id?: string
  is_used?: boolean
  used_at?: string | null
  used_by_phone?: string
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

export interface LoyaltyBalance {
  id: string
  phone: string
  customer_name: string
  points_balance: number
  total_earned: number
  total_redeemed: number
  created_at: string
  updated_at: string
}

export type LoyaltyAwardResult = {
  phone: string
  customer_name: string
  delta: number
  points_balance: number
  total_earned: number
  total_redeemed: number
  ledger_id: string
}

export interface CustomerPointsSummary {
  phone: string
  customer_name: string
  earned: number
  redeemed: number
  net: number
  orders: number
  last_at: string
}

export type PrinterPaperWidth = '80mm' | '58mm'

export interface PrinterSettings {
  id: number
  enabled: boolean
  paper_width: PrinterPaperWidth
  header_note_ar: string
  footer_note_ar: string
  print_server_url: string
  auto_print: boolean
  updated_at: string
}

export type PrinterSettingsUpdate = Partial<
  Omit<PrinterSettings, 'id' | 'updated_at'>
>

export type OrderStatus =
  | 'pending_review'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'

export const ORDER_STATUSES: OrderStatus[] = [
  'pending_review',
  'preparing',
  'out_for_delivery',
  'delivered',
]

export interface OrderItem {
  product_id?: string | null
  name_ar: string
  name_en: string
  qty: number
  price: number
}

export interface Order {
  id: string
  order_code: string
  customer_name: string
  customer_phone: string
  customer_address: string
  notes: string
  items: OrderItem[]
  subtotal: number
  discount_amount: number
  total_amount: number
  applied_code: string
  points_earned: number
  points_redeemed: number
  status: OrderStatus
  delivery_company: string
  tracking_note: string
  city_ar: string
  city_en: string
  delivery_fee: number
  created_at: string
  updated_at: string
}

export type OrderStatusUpdate = {
  status: OrderStatus
}

export interface LibyaDeliveryZone {
  id: string
  zone_key: string
  region_ar: string
  region_en: string
  city_ar: string
  city_en: string
  delivery_fee: number
  is_active: boolean
  sort_order: number
  updated_at: string
}

export type LibyaDeliveryZoneUpdate = Partial<
  Pick<LibyaDeliveryZone, 'delivery_fee' | 'is_active' | 'city_ar' | 'city_en' | 'region_ar' | 'region_en' | 'sort_order'>
>

export type LibyaDeliveryZoneInsert = {
  zone_key: string
  region_ar: string
  region_en: string
  city_ar: string
  city_en: string
  delivery_fee: number
  is_active?: boolean
  sort_order?: number
}

export const LIBYA_REGIONS = [
  {
    key: 'western',
    region_ar: 'المنطقة الغربية',
    region_en: 'Western Region',
  },
  {
    key: 'eastern',
    region_ar: 'المنطقة الشرقية',
    region_en: 'Eastern Region',
  },
  {
    key: 'central',
    region_ar: 'المنطقة الوسطى',
    region_en: 'Central Region',
  },
  {
    key: 'southern',
    region_ar: 'المنطقة الجنوبية',
    region_en: 'Southern Region',
  },
] as const

export type LibyaRegionKey = (typeof LIBYA_REGIONS)[number]['key']

export const DEFAULT_WHATSAPP = '0910594676'
export const DEFAULT_FACEBOOK =
  'https://www.facebook.com/share/1EEbhbyPF6/'
export const DEFAULT_TIKTOK =
  'https://www.tiktok.com/@ramaq.shop?_r=1&_t=ZS-9C5dLPhY1vY'

export const MAINTENANCE_PRESETS: Record<
  MaintenanceStatusType,
  {
    title_ar: string
    title_en: string
    message_ar: string
    message_en: string
  }
> = {
  maintenance: {
    title_ar: 'الموقع قيد الصيانة',
    title_en: 'Under Maintenance',
    message_ar: 'نقوم حالياً بتحديث المتجر وتحسين التجربة، سنعود قريباً.',
    message_en:
      'We are currently updating the store and improving your experience. We will be back shortly.',
  },
  development: {
    title_ar: 'المتجر تحت التطوير',
    title_en: 'Under Development',
    message_ar: 'نعمل على إطلاق تجربة أفضل. شكراً لصبركم.',
    message_en: 'We are preparing a better experience. Thank you for your patience.',
  },
  custom: {
    title_ar: 'رسالة مخصصة',
    title_en: 'Custom Message',
    message_ar: '',
    message_en: '',
  },
}

export type AdminRole = 'admin' | 'staff'

export type PermissionKey =
  | 'products'
  | 'categories'
  | 'offers'
  | 'orders'
  | 'delivery_and_contact'
  | 'discounts_and_loyalty'
  | 'site_status'
  | 'users'

export const ALL_PERMISSION_KEYS: PermissionKey[] = [
  'products',
  'categories',
  'offers',
  'orders',
  'delivery_and_contact',
  'discounts_and_loyalty',
  'site_status',
  'users',
]

export type AdminPermissions = Partial<Record<PermissionKey, boolean>>

export interface AdminUser {
  id: string
  username: string
  password: string
  display_name_ar: string
  role: AdminRole
  permissions: AdminPermissions
  is_active: boolean
  created_at: string
  updated_at: string
}

export type AdminUserInsert = {
  username: string
  password: string
  display_name_ar?: string
  role?: AdminRole
  permissions?: AdminPermissions
  is_active?: boolean
}

export type AdminUserUpdate = Partial<
  Pick<
    AdminUser,
    'username' | 'password' | 'display_name_ar' | 'role' | 'permissions' | 'is_active'
  >
>

export const DEFAULT_ADMIN_USERNAME = 'admin'
export const DEFAULT_ADMIN_PASSWORD = 'ramaq2026'

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  products: true,
  categories: true,
  offers: true,
  orders: true,
  delivery_and_contact: true,
  discounts_and_loyalty: true,
  site_status: true,
  users: true,
}

export const DEFAULT_STAFF_PERMISSIONS: AdminPermissions = {
  products: true,
  categories: true,
  offers: false,
  orders: true,
  delivery_and_contact: false,
  discounts_and_loyalty: false,
  site_status: false,
  users: false,
}
