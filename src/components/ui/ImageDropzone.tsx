import { useCallback, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MAX_IMAGE_BYTES, validateImageFile } from '@/utils/mediaUpload'

interface ImageDropzoneProps {
  label?: string
  value: string | null
  onChange: (url: string | null) => void
  onUpload: (file: File) => Promise<string>
  disabled?: boolean
}

export function ImageDropzone({
  label = 'رفع صورة',
  value,
  onChange,
  onUpload,
  disabled,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file || disabled) return
      setBusy(true)
      setError(null)
      try {
        validateImageFile(file)
        const url = await onUpload(file)
        onChange(url)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر رفع الصورة')
      } finally {
        setBusy(false)
      }
    },
    [disabled, onChange, onUpload],
  )

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-bold text-ink">{label}</span>
      <div
        className={`relative flex min-h-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border-strong bg-surface-muted ${
          disabled ? 'opacity-60' : ''
        }`}
      >
        {value ? (
          <img
            src={value}
            alt="معاينة الصورة"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-ink-soft">
            <ImagePlus className="size-8 text-brand" />
            <p className="text-sm font-semibold">اختر صورة من جهازك</p>
            <p className="text-xs">PNG / JPG / WEBP — حتى 5 ميغابايت</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          disabled={disabled || busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            void handleFile(file)
            e.currentTarget.value = ''
          }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          loading={busy}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          اختيار صورة
        </Button>
        {value ? (
          <Button
            variant="ghost"
            disabled={disabled || busy}
            onClick={() => onChange(null)}
          >
            <Trash2 className="size-4" />
            إزالة
          </Button>
        ) : null}
      </div>
      <p className="text-[11px] text-muted">
        الحد الأقصى {(MAX_IMAGE_BYTES / (1024 * 1024)).toFixed(0)} ميغابايت — بدون رابط خارجي
      </p>
      {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
    </div>
  )
}
