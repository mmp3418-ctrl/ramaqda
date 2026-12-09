import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/context/LanguageContext'

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useLanguage()
  return (
    <div className="panel flex min-h-40 items-center justify-center gap-3 px-4 py-8 text-sm font-semibold text-ink-soft">
      <span className="size-5 animate-spin rounded-full border-2 border-brand border-e-transparent" />
      {label || t('common.loading')}
    </div>
  )
}

export function EmptyBlock({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="panel flex min-h-40 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <p className="text-base font-extrabold text-ink">{title}</p>
      {description ? (
        <p className="max-w-md text-sm text-ink-soft">{description}</p>
      ) : null}
      {action ? (
        <Button className="mt-3" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}

export function ErrorBlock({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  const { t } = useLanguage()
  return (
    <div className="panel flex min-h-40 flex-col items-center justify-center gap-3 border-danger/30 px-4 py-8 text-center">
      <p className="text-sm font-bold text-danger">{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  )
}
