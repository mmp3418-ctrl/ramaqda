# لوحة تحكم الرمق | RAMAQ Admin

Arabic/English RTL↔LTR admin dashboard for **الرمق / RAMAQ**, connected to the live Supabase project shared with the storefront.

## Brand

- Primary: `#678C7B` (bright saturated accents)
- Secondary: `#FFFFFF`
- Light / Dark mode toggle
- Arabic (`RTL`) / English (`LTR`) language toggle

## Supabase

```env
VITE_SUPABASE_URL=https://fmeifsoskyrovayuxlap.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_JcnhWDFc0f7nvdK_rJ7CAw_MBErvSNB
VITE_SUPABASE_STORAGE_BUCKET=ramaq-media
```

### Tables

| Table | Admin module |
|-------|--------------|
| `products` | Products & pricing (`price`, `old_price`, AR/EN fields) |
| `site_settings` | Homepage intro, About, contact numbers |
| `offers` | Featured offers / announcements |
| `social_links` | Facebook, TikTok, WhatsApp, custom links |
| `discount_codes` | Published discount codes (`is_published`, `is_active`) |
| `loyalty_settings` | Points rules |
| `loyalty_ledger` | Customer points lookup by phone |

## Run

```bash
npm install
npm run dev
npm run build
```

## Defaults

- WhatsApp / Phone: `0910594676`
- Facebook: `https://www.facebook.com/share/1EEbhbyPF6/`
- TikTok: `https://www.tiktok.com/@ramaq.shop?_r=1&_t=ZS-9C5dLPhY1vY`
