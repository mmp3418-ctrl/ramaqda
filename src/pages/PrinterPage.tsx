import { useCallback, useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  defaultPrinterSettings,
  getPrinterSettings,
  updatePrinterSettings,
} from '@/services/printerService'
import type { PrinterPaperWidth, PrinterSettings } from '@/types/database'
import { friendlyError } from '@/utils/errors'

export function PrinterPage() {
  const { t } = useLanguage()
  const { push } = useToast()
  const [form, setForm] = useState<PrinterSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setForm(await getPrinterSettings())
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
      setForm(defaultPrinterSettings())
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const patch = useCallback(
    <K extends keyof PrinterSettings>(key: K, value: PrinterSettings[K]) => {
      setForm((prev) => (prev ? { ...prev, [key]: value } : prev))
    },
    [],
  )

  const handleSave = useCallback(async () => {
    if (!form) return
    setSaving(true)
    try {
      const saved = await updatePrinterSettings({
        enabled: form.enabled,
        paper_width: form.paper_width,
        header_note_ar: form.header_note_ar,
        footer_note_ar: form.footer_note_ar,
        print_server_url: form.print_server_url,
        auto_print: form.auto_print,
      })
      setForm(saved)
      push(t('printer.saved'), 'success')
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSaving(false)
    }
  }, [form, push, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error && !form) {
    return <ErrorBlock message={error} onRetry={() => void load()} />
  }
  if (!form) return null

  return (
    <div className="space-y-4 overflow-x-hidden">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle bg-gradient-to-l from-brand/15 via-brand-soft/50 to-transparent px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-ink sm:text-xl">
              {t('printer.title')}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{t('printer.subtitle')}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-xs font-bold text-brand-dark">
            <Printer className="size-4" />
            {form.enabled ? t('printer.enabled') : t('printer.disabled')}
          </span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <label className="flex min-h-11 w-full max-w-md cursor-pointer items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface-muted px-3">
            <span className="text-sm font-bold text-ink">{t('printer.enable')}</span>
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-brand)]"
              checked={form.enabled}
              onChange={(e) => patch('enabled', e.target.checked)}
            />
          </label>

          <label className="flex min-h-11 w-full max-w-md cursor-pointer items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface-muted px-3">
            <span className="text-sm font-bold text-ink">
              {t('printer.autoPrint')}
            </span>
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-brand)]"
              checked={form.auto_print}
              onChange={(e) => patch('auto_print', e.target.checked)}
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-ink">
              {t('printer.paperWidth')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {(['80mm', '58mm'] as PrinterPaperWidth[]).map((width) => (
                <button
                  key={width}
                  type="button"
                  onClick={() => patch('paper_width', width)}
                  className={`min-h-11 rounded-md px-4 text-sm font-bold transition duration-200 ${
                    form.paper_width === width
                      ? 'bg-brand text-canvas'
                      : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-brand-soft'
                  }`}
                >
                  {width === '80mm' ? t('printer.paper80') : t('printer.paper58')}
                </button>
              ))}
            </div>
          </fieldset>

          <TextAreaField
            label={t('printer.headerNote')}
            rows={2}
            value={form.header_note_ar}
            onChange={(e) => patch('header_note_ar', e.target.value)}
            placeholder={t('printer.headerPlaceholder')}
          />

          <TextAreaField
            label={t('printer.footerNote')}
            rows={2}
            value={form.footer_note_ar}
            onChange={(e) => patch('footer_note_ar', e.target.value)}
            placeholder={t('printer.footerPlaceholder')}
          />

          <TextField
            label={t('printer.serverUrl')}
            value={form.print_server_url}
            onChange={(e) => patch('print_server_url', e.target.value)}
            placeholder={t('printer.serverPlaceholder')}
            hint={t('printer.serverHint')}
            dir="ltr"
          />

          <Button loading={saving} onClick={() => void handleSave()}>
            {t('common.save')}
          </Button>
        </div>
      </section>
    </div>
  )
}
