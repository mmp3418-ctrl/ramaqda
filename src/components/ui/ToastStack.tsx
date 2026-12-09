import { useToast } from '@/context/ToastContext'

const toneClass = {
  success: 'border-success/30 bg-[#edf8f0] text-success',
  error: 'border-danger/30 bg-[#fef3f2] text-danger',
  info: 'border-brand/30 bg-brand-soft text-brand-dark',
} as const

export function ToastStack() {
  const { toasts, dismiss } = useToast()

  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={`pointer-events-auto max-w-md rounded-lg border px-4 py-3 text-sm font-bold shadow-panel transition duration-200 ${toneClass[toast.tone]}`}
          onClick={() => dismiss(toast.id)}
        >
          {toast.message}
        </button>
      ))}
    </div>
  )
}
