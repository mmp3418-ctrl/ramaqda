import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  FileText,
  Gift,
  MapPinned,
  Package,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { listDiscountCodes } from '@/services/discountService'
import { getLoyaltySettings } from '@/services/loyaltyService'
import { listOffers } from '@/services/offerService'
import { listOrders } from '@/services/orderService'
import { listProducts } from '@/services/productService'
import { getSiteSettings } from '@/services/settingsService'
import { getDiscountBadgeState } from '@/utils/discountStatus'
import { friendlyError } from '@/utils/errors'
import type { PermissionKey } from '@/types/database'

interface Stats {
  products: number
  offers: number
  codes: number
  orders: number
  whatsapp: string
  loyaltyOn: boolean
  maintenance: boolean
  siteNameAr: string
}

export function OverviewPage() {
  const { t, locale } = useLanguage()
  const { can, user } = useAuth()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [products, offers, codes, settings, loyalty, orders] =
        await Promise.all([
          listProducts(),
          listOffers(),
          listDiscountCodes(),
          getSiteSettings(),
          getLoyaltySettings(),
          listOrders(),
        ])
      setStats({
        products: products.length,
        offers: offers.filter((o) => o.is_active).length,
        codes: codes.filter((c) => getDiscountBadgeState(c) === 'available')
          .length,
        orders: orders.length,
        whatsapp: settings.whatsapp_number || '0910594676',
        loyaltyOn: loyalty.is_enabled,
        maintenance: settings.maintenance_mode,
        siteNameAr: settings.site_name_ar || settings.brand_name_ar || 'الرمق',
      })
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const cards = useMemo(() => {
    if (!stats) return []
    const all = [
      {
        label: t('nav.products'),
        value: String(stats.products),
        hint: `${stats.offers} ${t('content.offers')}`,
        to: '/products',
        icon: Package,
        perm: 'products' as PermissionKey,
      },
      {
        label: t('promotions.codes'),
        value: String(stats.codes),
        hint: t('common.published'),
        to: '/promotions',
        icon: Gift,
        perm: 'discounts_and_loyalty' as PermissionKey,
      },
      {
        label: t('nav.orders'),
        value: String(stats.orders),
        hint: t('orders.listSubtitle'),
        to: '/orders',
        icon: ClipboardList,
        perm: 'orders' as PermissionKey,
      },
      {
        label: t('nav.deliveryContact'),
        value: stats.whatsapp,
        hint: t('deliveryContact.subtitle'),
        to: '/delivery-contact',
        icon: MapPinned,
        perm: 'delivery_and_contact' as PermissionKey,
      },
      {
        label: t('nav.content'),
        value: String(stats.offers),
        hint: t('content.subtitle'),
        to: '/content',
        icon: FileText,
        perm: 'offers' as PermissionKey,
      },
      {
        label: t('nav.storeStatus'),
        value: stats.maintenance ? t('storeStatus.on') : t('storeStatus.off'),
        hint: t('storeStatus.toggle'),
        to: '/store-status',
        icon: ShieldAlert,
        perm: 'site_status' as PermissionKey,
      },
      {
        label: t('nav.users'),
        value: user?.username || '—',
        hint: t('users.subtitle'),
        to: '/users',
        icon: Users,
        perm: null as PermissionKey | null,
      },
    ]
    return all.filter((card) => !card.perm || can(card.perm))
  }, [stats, t, can, user?.username])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!stats) return null

  return (
    <div className="space-y-5 overflow-x-hidden">
      <section className="panel overflow-hidden">
        <div className="bg-gradient-to-l from-brand/20 via-brand-soft to-transparent px-4 py-5 sm:px-6">
          <p className="text-sm font-bold text-brand-dark">
            {stats.siteNameAr} · RAMAQ
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-ink sm:text-2xl">
            {t('overview.hero')}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-soft">{t('overview.desc')}</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="panel group flex items-start gap-3 p-4 transition duration-200 hover:border-brand/40"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand text-canvas">
              <card.icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-muted">{card.label}</p>
              <p className="mt-1 truncate text-lg font-extrabold tabular-nums text-ink">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-ink-soft">{card.hint}</p>
            </div>
            <ArrowLeft
              className={`mt-1 size-4 shrink-0 text-muted transition duration-200 group-hover:text-brand ${
                locale === 'en' ? 'rotate-180' : ''
              }`}
            />
          </Link>
        ))}
      </section>
    </div>
  )
}
