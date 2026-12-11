import { useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { ReceiptShell } from '@/components/receipt/ReceiptShell'
import { ToastStack } from '@/components/ui/ToastStack'
import { useLanguage } from '@/context/LanguageContext'
import type { TranslationKey } from '@/i18n/translations'

const titles: Record<
  string,
  { title: TranslationKey; subtitle?: TranslationKey }
> = {
  '/': { title: 'overview.title', subtitle: 'overview.subtitle' },
  '/products': { title: 'products.title', subtitle: 'products.subtitle' },
  '/content': { title: 'content.title', subtitle: 'content.subtitle' },
  '/delivery-contact': {
    title: 'deliveryContact.title',
    subtitle: 'deliveryContact.subtitle',
  },
  '/promotions': {
    title: 'promotions.title',
    subtitle: 'promotions.subtitle',
  },
  '/orders': {
    title: 'orders.title',
    subtitle: 'orders.subtitle',
  },
  '/printer': {
    title: 'printer.title',
    subtitle: 'printer.subtitle',
  },
  '/store-status': {
    title: 'storeStatus.title',
    subtitle: 'storeStatus.subtitle',
  },
  '/users': {
    title: 'users.title',
    subtitle: 'users.subtitle',
  },
}

export function AdminLayout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const meta = useMemo(() => titles[pathname] ?? titles['/'], [pathname])

  return (
    <div className="flex min-h-screen overflow-x-hidden">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={t(meta.title)}
          subtitle={meta.subtitle ? t(meta.subtitle) : undefined}
          onMenu={() => setOpen(true)}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
      <ToastStack />
      <ReceiptShell />
    </div>
  )
}
