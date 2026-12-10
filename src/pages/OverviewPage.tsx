import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  FileText,
  Gift,
  Package,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react'
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { listDiscountCodes } from '@/services/discountService'
import { getLoyaltySettings } from '@/services/loyaltyService'
import { listOffers } from '@/services/offerService'
import { listOrders } from '@/services/orderService'
import { listProducts } from '@/services/productService'
import { getSiteSettings } from '@/services/settingsService'
import { listSocialLinks } from '@/services/socialService'
import { getDiscountBadgeState } from '@/utils/discountStatus'
import { friendlyError } from '@/utils/errors'

interface Stats {
  products: number
  offers: number
  codes: number
  social: number
  orders: number
  whatsapp: string
  loyaltyOn: boolean
  maintenance: boolean
}

export function OverviewPage() {
  const { t, locale } = useLanguage()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [products, offers, codes, social, settings, loyalty, orders] =
        await Promise.all([
          listProducts(),
          listOffers(),
          listDiscountCodes(),
          listSocialLinks(),
          getSiteSettings(),
          getLoyaltySettings(),
          listOrders(),
        ])
      setStats({
        products: products.length,
        offers: offers.filter((o) => o.is_active).length,
        codes: codes.filter((c) => getDiscountBadgeState(c) === 'available')
          .length,
        social: social.filter((s) => s.is_active).length,
        orders: orders.length,
        whatsapp: settings.whatsapp_number || '0910594676',
        loyaltyOn: loyalty.is_enabled,
        maintenance: settings.maintenance_mode,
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
    return [
      {
        label: t('nav.products'),
        value: String(stats.products),
        hint: `${stats.offers} ${t('content.offers')}`,
        to: '/products',
        icon: Package,
      },
      {
        label: t('promotions.codes'),
        value: String(stats.codes),
        hint: t('common.published'),
        to: '/promotions',
        icon: Gift,
      },
      {
        label: t('contact.social'),
        value: String(stats.social),
        hint: stats.whatsapp,
        to: '/contact',
        icon: PhoneCall,
      },
      {
        label: t('promotions.loyalty'),
        value: stats.loyaltyOn ? t('common.active') : t('common.inactive'),
        hint: t('content.about'),
        to: '/promotions',
        icon: FileText,
      },
      {
        label: t('nav.orders'),
        value: String(stats.orders),
        hint: t('orders.listSubtitle'),
        to: '/orders',
        icon: ClipboardList,
      },
      {
        label: t('nav.storeStatus'),
        value: stats.maintenance ? t('storeStatus.on') : t('storeStatus.off'),
        hint: t('storeStatus.toggle'),
        to: '/store-status',
        icon: ShieldAlert,
      },
    ]
  }, [stats, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!stats) return null

  return (
    <div className="space-y-5">
      <section className="panel overflow-hidden">
        <div className="bg-gradient-to-l from-brand/20 via-brand-soft to-transparent px-4 py-5 sm:px-6">
          <p className="text-sm font-bold text-brand-dark">رمق · RAMAQ</p>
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
