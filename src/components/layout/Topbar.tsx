import { Languages, LogOut, Menu, Moon, Sun } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { useTheme } from '@/context/ThemeContext'

interface TopbarProps {
  title: string
  subtitle?: string
  onMenu: () => void
}

export function Topbar({ title, subtitle, onMenu }: TopbarProps) {
  const { t, locale, toggleLocale } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const { logout } = useAuth()

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
      <div className="flex items-start gap-2 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          className="mt-0.5 inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-canvas text-ink hover:bg-surface-muted lg:hidden"
          onClick={onMenu}
          aria-label={t('nav.openMenu')}
        >
          <Menu className="size-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold text-ink sm:text-xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-subtle bg-canvas px-2.5 text-xs font-bold text-ink hover:bg-brand-soft sm:px-3"
            aria-label={t('common.theme')}
            title={theme === 'light' ? t('common.dark') : t('common.light')}
          >
            {theme === 'light' ? (
              <Moon className="size-4" />
            ) : (
              <Sun className="size-4" />
            )}
            <span className="hidden sm:inline">
              {theme === 'light' ? t('common.dark') : t('common.light')}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-subtle bg-canvas px-2.5 text-xs font-bold text-ink hover:bg-brand-soft sm:px-3"
            aria-label={t('common.language')}
          >
            <Languages className="size-4" />
            <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-subtle bg-canvas px-2.5 text-xs font-bold text-ink hover:bg-brand-soft sm:px-3"
            aria-label={t('auth.logout')}
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">{t('auth.logout')}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
