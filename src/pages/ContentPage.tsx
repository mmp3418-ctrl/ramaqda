import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  isSiteContentEmpty,
  withContentDefaults,
} from '@/data/siteDefaults'
import {
  createOffer,
  deleteOffer,
  listOffers,
  updateOffer,
} from '@/services/offerService'
import {
  getSiteSettings,
  publishDefaultSiteContent,
  updateSiteSettings,
} from '@/services/settingsService'
import type { Offer, OfferInsert, SiteSettings } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { parseLydInput } from '@/utils/money'

type SettingsForm = Pick<
  SiteSettings,
  | 'brand_name_ar'
  | 'brand_name_en'
  | 'hero_badge_ar'
  | 'hero_badge_en'
  | 'hero_title_ar'
  | 'hero_title_en'
  | 'hero_subtitle_ar'
  | 'hero_subtitle_en'
  | 'hero_image_url'
  | 'about_title_ar'
  | 'about_title_en'
  | 'about_body_ar'
  | 'about_body_en'
  | 'about_image_url'
>

interface OfferForm {
  title_ar: string
  title_en: string
  subtitle_ar: string
  subtitle_en: string
  badge_ar: string
  badge_en: string
  image_url: string
  discount_percent: string
  is_active: boolean
}

function emptyOfferForm(): OfferForm {
  return {
    title_ar: '',
    title_en: '',
    subtitle_ar: '',
    subtitle_en: '',
    badge_ar: '',
    badge_en: '',
    image_url: '',
    discount_percent: '0',
    is_active: true,
  }
}

function fromOffer(row: Offer): OfferForm {
  return {
    title_ar: row.title_ar,
    title_en: row.title_en,
    subtitle_ar: row.subtitle_ar,
    subtitle_en: row.subtitle_en,
    badge_ar: row.badge_ar,
    badge_en: row.badge_en,
    image_url: row.image_url,
    discount_percent: String(row.discount_percent || 0),
    is_active: row.is_active,
  }
}

export function ContentPage() {
  const { t, locale } = useLanguage()
  const { push } = useToast()
  const [settings, setSettings] = useState<SettingsForm | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishingDefaults, setPublishingDefaults] = useState(false)
  const [showDefaultsHint, setShowDefaultsHint] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [offerModal, setOfferModal] = useState(false)
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null)
  const [offerForm, setOfferForm] = useState<OfferForm>(emptyOfferForm)
  const [savingOffer, setSavingOffer] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [siteRaw, offerRows] = await Promise.all([
        getSiteSettings(),
        listOffers(),
      ])
      const empty = isSiteContentEmpty(siteRaw)
      const site = withContentDefaults(siteRaw)
      setShowDefaultsHint(empty)
      setSettings({
        brand_name_ar: site.brand_name_ar,
        brand_name_en: site.brand_name_en,
        hero_badge_ar: site.hero_badge_ar,
        hero_badge_en: site.hero_badge_en,
        hero_title_ar: site.hero_title_ar,
        hero_title_en: site.hero_title_en,
        hero_subtitle_ar: site.hero_subtitle_ar,
        hero_subtitle_en: site.hero_subtitle_en,
        hero_image_url: site.hero_image_url,
        about_title_ar: site.about_title_ar,
        about_title_en: site.about_title_en,
        about_body_ar: site.about_body_ar,
        about_body_en: site.about_body_en,
        about_image_url: site.about_image_url,
      })
      setOffers(offerRows)
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const patchSettings = useCallback(
    <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => {
      setSettings((prev) => (prev ? { ...prev, [key]: value } : prev))
    },
    [],
  )

  const handleSaveSettings = useCallback(async () => {
    if (!settings) return
    setSaving(true)
    try {
      await updateSiteSettings(settings)
      push(t('content.saved'), 'success')
      setShowDefaultsHint(false)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setSaving(false)
    }
  }, [load, push, settings, t])

  const handlePublishDefaults = useCallback(async () => {
    setPublishingDefaults(true)
    try {
      if (settings) {
        await updateSiteSettings(settings)
      } else {
        await publishDefaultSiteContent()
      }
      push(t('content.saved'), 'success')
      setShowDefaultsHint(false)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setPublishingDefaults(false)
    }
  }, [load, push, settings, t])

  const openOfferCreate = useCallback(() => {
    setEditingOffer(null)
    setOfferForm(emptyOfferForm())
    setOfferModal(true)
  }, [])

  const openOfferEdit = useCallback((row: Offer) => {
    setEditingOffer(row)
    setOfferForm(fromOffer(row))
    setOfferModal(true)
  }, [])

  const handleSaveOffer = useCallback(async () => {
    const percent = parseLydInput(offerForm.discount_percent || '0')
    if (percent === null) {
      push(t('products.invalidPrice'), 'error')
      return
    }
    const payload: OfferInsert = {
      title_ar: offerForm.title_ar.trim(),
      title_en: offerForm.title_en.trim(),
      subtitle_ar: offerForm.subtitle_ar.trim(),
      subtitle_en: offerForm.subtitle_en.trim(),
      badge_ar: offerForm.badge_ar.trim(),
      badge_en: offerForm.badge_en.trim(),
      image_url: offerForm.image_url.trim(),
      discount_percent: percent,
      is_active: offerForm.is_active,
    }
    setSavingOffer(true)
    try {
      if (editingOffer) await updateOffer(editingOffer.id, payload)
      else await createOffer(payload)
      push(t('content.offerSaved'), 'success')
      setOfferModal(false)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSavingOffer(false)
    }
  }, [editingOffer, load, offerForm, push, t])

  const handleDeleteOffer = useCallback(
    async (id: string) => {
      setDeletingId(id)
      try {
        await deleteOffer(id)
        push(t('content.offerDeleted'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setDeletingId(null)
      }
    },
    [load, push, t],
  )

  const toggleOffer = useCallback(
    async (row: Offer) => {
      try {
        await updateOffer(row.id, { is_active: !row.is_active })
        push(t('content.offerSaved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      }
    },
    [load, push, t],
  )

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!settings) return null

  return (
    <div className="space-y-4">
      {showDefaultsHint ? (
        <div className="panel border-brand/40 bg-brand-soft px-4 py-3 text-sm font-semibold text-ink">
          {t('content.defaultsHint')}
        </div>
      ) : null}

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('content.hero')}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label="Brand AR" value={settings.brand_name_ar} onChange={(e) => patchSettings('brand_name_ar', e.target.value)} />
          <TextField label="Brand EN" value={settings.brand_name_en} onChange={(e) => patchSettings('brand_name_en', e.target.value)} />
          <TextField label="Hero badge AR" value={settings.hero_badge_ar} onChange={(e) => patchSettings('hero_badge_ar', e.target.value)} />
          <TextField label="Hero badge EN" value={settings.hero_badge_en} onChange={(e) => patchSettings('hero_badge_en', e.target.value)} />
          <TextField label="Hero title AR" value={settings.hero_title_ar} onChange={(e) => patchSettings('hero_title_ar', e.target.value)} />
          <TextField label="Hero title EN" value={settings.hero_title_en} onChange={(e) => patchSettings('hero_title_en', e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextAreaField label="Hero subtitle AR / نبذة" rows={3} value={settings.hero_subtitle_ar} onChange={(e) => patchSettings('hero_subtitle_ar', e.target.value)} />
          <TextAreaField label="Hero subtitle EN" rows={3} value={settings.hero_subtitle_en} onChange={(e) => patchSettings('hero_subtitle_en', e.target.value)} />
        </div>
        <TextField label="Hero image URL" value={settings.hero_image_url} onChange={(e) => patchSettings('hero_image_url', e.target.value)} />
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('content.about')}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label="About title AR" value={settings.about_title_ar} onChange={(e) => patchSettings('about_title_ar', e.target.value)} />
          <TextField label="About title EN" value={settings.about_title_en} onChange={(e) => patchSettings('about_title_en', e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextAreaField label="About body AR" rows={5} value={settings.about_body_ar} onChange={(e) => patchSettings('about_body_ar', e.target.value)} />
          <TextAreaField label="About body EN" rows={5} value={settings.about_body_en} onChange={(e) => patchSettings('about_body_en', e.target.value)} />
        </div>
        <TextField label="About image URL" value={settings.about_image_url} onChange={(e) => patchSettings('about_image_url', e.target.value)} />
      </section>

      <div className="sticky bottom-3 z-20 flex flex-col gap-2 sm:flex-row">
        <Button
          className="w-full shadow-panel sm:w-auto"
          loading={publishingDefaults || saving}
          onClick={() => void handlePublishDefaults()}
        >
          {t('content.publishDefaults')}
        </Button>
        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          loading={saving}
          disabled={publishingDefaults}
          onClick={() => void handleSaveSettings()}
        >
          {t('common.save')}
        </Button>
      </div>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-extrabold text-ink">{t('content.offers')}</h2>
          <Button onClick={openOfferCreate}>
            <Plus className="size-4" />
            {t('content.offerNew')}
          </Button>
        </div>

        {offers.length === 0 ? (
          <EmptyBlock title={t('content.offers')} action={{ label: t('content.offerNew'), onClick: openOfferCreate }} />
        ) : (
          <div className="space-y-3">
            {offers.map((row) => {
              const title = locale === 'en' ? row.title_en || row.title_ar : row.title_ar || row.title_en
              return (
                <article key={row.id} className="rounded-lg border border-border-subtle bg-surface-muted p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-ink">{title}</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {(locale === 'en' ? row.subtitle_en : row.subtitle_ar) || '—'}
                        {row.discount_percent > 0 ? ` · ${row.discount_percent}%` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" className="min-h-10 px-2" onClick={() => openOfferEdit(row)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-10 px-2 text-danger"
                        loading={deletingId === row.id}
                        onClick={() => void handleDeleteOffer(row.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleOffer(row)}
                    className={`mt-3 min-h-9 rounded-md px-2.5 text-xs font-bold ${
                      row.is_active ? 'bg-brand text-canvas' : 'border border-border-subtle bg-canvas text-ink-soft'
                    }`}
                  >
                    {row.is_active ? t('common.active') : t('common.inactive')}
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {offerModal ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
          <button type="button" className="absolute inset-0 bg-scrim/45" onClick={() => setOfferModal(false)} />
          <div className="relative z-10 w-full max-w-md space-y-3 rounded-t-2xl border border-border-subtle bg-canvas p-4 shadow-panel sm:rounded-2xl">
            <h3 className="text-base font-extrabold text-ink">
              {editingOffer ? t('common.edit') : t('content.offerNew')}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="Title AR" value={offerForm.title_ar} onChange={(e) => setOfferForm((p) => ({ ...p, title_ar: e.target.value }))} />
              <TextField label="Title EN" value={offerForm.title_en} onChange={(e) => setOfferForm((p) => ({ ...p, title_en: e.target.value }))} />
              <TextField label="Subtitle AR" value={offerForm.subtitle_ar} onChange={(e) => setOfferForm((p) => ({ ...p, subtitle_ar: e.target.value }))} />
              <TextField label="Subtitle EN" value={offerForm.subtitle_en} onChange={(e) => setOfferForm((p) => ({ ...p, subtitle_en: e.target.value }))} />
              <TextField label="Badge AR" value={offerForm.badge_ar} onChange={(e) => setOfferForm((p) => ({ ...p, badge_ar: e.target.value }))} />
              <TextField label="Badge EN" value={offerForm.badge_en} onChange={(e) => setOfferForm((p) => ({ ...p, badge_en: e.target.value }))} />
            </div>
            <TextField label="Image URL" value={offerForm.image_url} onChange={(e) => setOfferForm((p) => ({ ...p, image_url: e.target.value }))} />
            <TextField
              label="Discount %"
              className="tabular-nums"
              value={offerForm.discount_percent}
              onChange={(e) => setOfferForm((p) => ({ ...p, discount_percent: e.target.value }))}
            />
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-brand)]"
                checked={offerForm.is_active}
                onChange={(e) => setOfferForm((p) => ({ ...p, is_active: e.target.checked }))}
              />
              {t('common.active')}
            </label>
            <div className="flex gap-2">
              <Button className="flex-1" loading={savingOffer} onClick={() => void handleSaveOffer()}>
                {t('common.save')}
              </Button>
              <Button variant="secondary" onClick={() => setOfferModal(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
