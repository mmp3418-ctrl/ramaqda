import { NavLink } from 'react-router-dom'
import {
  ClipboardList,
  FileText,
  Gift,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Package,
  Printer,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import type { TranslationKey } from '@/i18n/translations'
import type { PermissionKey } from '@/types/database'

const links: Array<{
  to: string
  icon: typeof LayoutDashboard
  key: TranslationKey
  perm?: PermissionKey
  end?: boolean
}> = [
  { to: '/', icon: LayoutDashboard, key: 'nav.overview', end: true },
  { to: '/products', icon: Package, key: 'nav.products', perm: 'products' },
  { to: '/content', icon: FileText, key: 'nav.content', perm: 'offers' },
  {
    to: '/delivery-contact',
    icon: MapPinned,
    key: 'nav.deliveryContact',
    perm: 'delivery_and_contact',
  },
  {
    to: '/promotions',
    icon: Gift,
    key: 'nav.promotions',
    perm: 'discounts_and_loyalty',
  },
  { to: '/orders', icon: ClipboardList, key: 'nav.orders', perm: 'orders' },
  { to: '/printer', icon: Printer, key: 'nav.printer', perm: 'orders' },
  {
    to: '/store-status',
    icon: ShieldAlert,
    key: 'nav.storeStatus',
    perm: 'site_status',
  },
  { to: '/users', icon: Users, key: 'nav.users' },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useLanguage()
  const { user, can, logout } = useAuth()

  const visibleLinks = links.filter(
    (link) => !link.perm || can(link.perm),
  )

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-scrim/40 transition duration-200 lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden={!open}
      />

      <aside
        className={`fixed inset-y-0 start-0 z-50 flex w-[min(18rem,88vw)] flex-col border-e border-border-subtle bg-surface-elevated transition duration-200 lg:static lg:translate-x-0 ${
          open
            ? 'translate-x-0'
            : 'max-lg:-translate-x-full max-lg:rtl:translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <BrandLogo size="md" showWordmark className="min-w-0 flex-1" />
          <button
            type="button"
            className="shrink-0 rounded-md p-2 text-ink hover:bg-surface-muted lg:hidden"
            onClick={onClose}
            aria-label={t('nav.closeMenu')}
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-3">
          {visibleLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-bold transition duration-200 ${
                  isActive
                    ? 'bg-brand-soft text-ink'
                    : 'text-ink-soft hover:bg-surface-muted hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex size-9 items-center justify-center rounded-md transition duration-200 ${
                      isActive
                        ? 'bg-brand text-canvas shadow-sm'
                        : 'bg-surface-muted text-ink'
                    }`}
                  >
                    <link.icon className="size-5" strokeWidth={2} />
                  </span>
                  <span className="truncate leading-snug">{t(link.key)}</span>
                  {isActive ? (
                    <span className="ms-auto h-8 w-1 rounded-full bg-brand-bright" />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-border-subtle p-4">
          <div className="rounded-lg border border-border-subtle bg-surface-muted px-3 py-2.5">
            <p className="truncate text-[11px] font-bold text-muted">
              {user?.display_name_ar || user?.username || t('brand.admin')}
            </p>
            <p className="mt-1 text-xs font-semibold text-success">
              {user?.role === 'admin'
                ? t('users.roleAdmin')
                : t('users.roleStaff')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              logout()
              onClose()
            }}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border-subtle bg-canvas px-3 text-sm font-bold text-ink hover:bg-surface-muted"
          >
            <LogOut className="size-4" />
            {t('auth.logout')}
          </button>
        </div>
      </aside>
    </>
  )
}
