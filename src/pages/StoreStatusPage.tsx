import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import { getSiteSettings, updateSiteSettings } from '@/services/settingsService'
import {
  MAINTENANCE_PRESETS,
  type MaintenanceStatusType,
  type SiteSettings,
} from '@/types/database'
import { friendlyError } from '@/utils/errors'

interface StatusForm {
  maintenance_mode: boolean
  maintenance_status_type: MaintenanceStatusType
  maintenance_title_ar: string
  maintenance_title_en: string
  maintenance_message_ar: string
  maintenance_message_en: string
}

function toForm(site: SiteSettings): StatusForm {
  return {
    maintenance_mode: site.maintenance_mode,
    maintenance_status_type: site.maintenance_status_type,
    maintenance_title_ar: site.maintenance_title_ar,
    maintenance_title_en: site.maintenance_title_en,
    maintenance_message_ar: site.maintenance_message_ar,
    maintenance_message_en: site.maintenance_message_en,
  }
}

export function StoreStatusPage() {
  const { t } = useLanguage()
  const { push } = useToast()
  const [form, setForm] = useState<StatusForm | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const site = await getSiteSettings()
      setForm(toForm(site))
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const presets = useMemo(
    () =>
      [
        {
          type: 'maintenance' as const,
          label: t('storeStatus.presetMaintenance'),
        },
        {
          type: 'development' as const,
          label: t('storeStatus.presetDevelopment'),
        },
        {
          type: 'custom' as const,
          label: t('storeStatus.presetCustom'),
        },
      ] as const,
    [t],
  )

  const applyPreset = useCallback((type: MaintenanceStatusType) => {
    const preset = MAINTENANCE_PRESETS[type]
    setForm((prev) => {
      if (!prev) return prev
      if (type === 'custom') {
        return { ...prev, maintenance_status_type: type }
      }
      return {
        ...prev,
        maintenance_status_type: type,
        maintenance_title_ar: preset.title_ar,
        maintenance_title_en: preset.title_en,
        maintenance_message_ar: preset.message_ar,
        maintenance_message_en: preset.message_en,
      }
    })
  }, [])

  const persistStatus = useCallback(
    async (next: StatusForm) => {
      setSaving(true)
      try {
        await updateSiteSettings({
          maintenance_mode: Boolean(next.maintenance_mode),
          maintenance_status_type: next.maintenance_status_type,
          maintenance_title_ar: next.maintenance_title_ar.trim(),
          maintenance_title_en: next.maintenance_title_en.trim(),
          maintenance_message_ar: next.maintenance_message_ar.trim(),
          maintenance_message_en: next.maintenance_message_en.trim(),
        })
        push(t('storeStatus.saved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      } finally {
        setSaving(false)
      }
    },
    [load, push, t],
  )

  const handleSave = useCallback(async () => {
    if (!form) return
    await persistStatus(form)
  }, [form, persistStatus])

  const handleToggleMaintenance = useCallback(async () => {
    if (!form || saving) return
    const next = {
      ...form,
      maintenance_mode: !form.maintenance_mode,
    }
    setForm(next)
    await persistStatus(next)
  }, [form, persistStatus, saving])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!form) return null

  return (
    <div className="space-y-4">
      <section
        className={`panel overflow-hidden border ${
          form.maintenance_mode
            ? 'border-warning/40 bg-gradient-to-l from-warning/10 via-brand-soft to-transparent'
            : 'border-success/30 bg-gradient-to-l from-success/10 via-brand-soft to-transparent'
        }`}
      >
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-ink">
              {t('storeStatus.toggle')}
            </h2>
            <p className="mt-1 text-sm font-semibold text-ink-soft">
              {form.maintenance_mode ? t('storeStatus.on') : t('storeStatus.off')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.maintenance_mode}
            disabled={saving}
            onClick={() => void handleToggleMaintenance()}
            className={`relative h-12 w-[4.5rem] shrink-0 rounded-full transition duration-200 disabled:opacity-60 ${
              form.maintenance_mode ? 'bg-warning' : 'bg-brand'
            }`}
          >
            <span
              className={`absolute top-1 size-10 rounded-full bg-canvas shadow transition duration-200 ${
                form.maintenance_mode ? 'start-1' : 'start-[1.75rem]'
              }`}
            />
          </button>
        </div>
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset.type}
              type="button"
              onClick={() => applyPreset(preset.type)}
              className={`min-h-11 rounded-md px-3 text-sm font-bold transition duration-200 ${
                form.maintenance_status_type === preset.type
                  ? 'bg-brand text-canvas'
                  : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-surface-muted'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label={t('storeStatus.titleAr')}
            value={form.maintenance_title_ar}
            onChange={(e) =>
              setForm((prev) =>
                prev ? { ...prev, maintenance_title_ar: e.target.value } : prev,
              )
            }
          />
          <TextField
            label={t('storeStatus.titleEn')}
            value={form.maintenance_title_en}
            onChange={(e) =>
              setForm((prev) =>
                prev ? { ...prev, maintenance_title_en: e.target.value } : prev,
              )
            }
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextAreaField
            label={t('storeStatus.messageAr')}
            rows={4}
            value={form.maintenance_message_ar}
            onChange={(e) =>
              setForm((prev) =>
                prev
                  ? { ...prev, maintenance_message_ar: e.target.value }
                  : prev,
              )
            }
          />
          <TextAreaField
            label={t('storeStatus.messageEn')}
            rows={4}
            value={form.maintenance_message_en}
            onChange={(e) =>
              setForm((prev) =>
                prev
                  ? { ...prev, maintenance_message_en: e.target.value }
                  : prev,
              )
            }
          />
        </div>
      </section>

      <div className="sticky bottom-3 z-20">
        <Button
          className="w-full shadow-panel sm:w-auto"
          loading={saving}
          onClick={() => void handleSave()}
        >
          {t('common.save')}
        </Button>
      </div>
    </div>
  )
}
