interface BrandLogoProps {
  size?: 'sm' | 'md'
  showWordmark?: boolean
  className?: string
}

const sizes = {
  sm: 'size-9 text-sm',
  md: 'size-11 text-base',
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-brand font-extrabold text-canvas ${sizes[size]}`}
        aria-hidden
      >
        ر
      </span>
      {showWordmark ? (
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold leading-tight text-ink">
            رمق
          </p>
          <p className="truncate text-[11px] font-semibold tracking-wide text-muted">
            RAMAQ Admin
          </p>
        </div>
      ) : null}
    </div>
  )
}
