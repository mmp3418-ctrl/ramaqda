import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  loading?: boolean
  children: ReactNode
}

const variants: Record<Variant, string> = {
  primary:
    'bg-brand text-canvas hover:bg-brand-dark shadow-sm disabled:bg-brand/50',
  secondary:
    'border border-border-subtle bg-canvas text-ink hover:bg-surface-muted',
  ghost: 'bg-transparent text-ink hover:bg-brand-soft',
  danger: 'bg-danger text-canvas hover:bg-[#a61f1f] disabled:bg-danger/50',
}

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-bold transition duration-200 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-e-transparent" />
      ) : null}
      {children}
    </button>
  )
}
