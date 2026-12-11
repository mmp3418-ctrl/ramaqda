import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextAreaField, TextField } from '@/components/ui/Field'
import { ImageDropzone } from '@/components/ui/ImageDropzone'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useSiteBrand } from '@/context/SiteBrandContext'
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
  uploadContentImage,
  uploadOfferImage,
} from '@/services/productService'
import {
  getSiteSettings,
  publishDefaultSiteContent,
  updateSiteSettings,
} from '@/services/settingsService'
import {
  DEFAULT_SITE_NAME_AR,
  type Offer,
  type OfferInsert,
  type SiteSettings,
} from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { parseLydInput } from '@/utils/money'

type SettingsForm = Pick<
  SiteSettings,
  | 'site_name_ar'
  | 'brand_name_ar'
  | 'hero_badge_ar'
  | 'hero_title_ar'
  | 'hero_subtitle_ar'
  | 'hero_image_url'
  | 'about_title_ar'
  | 'about_body_ar'
  | 'about_image_url'
>

interface OfferForm {
  title_ar: string
  subtitle_ar: string
  badge_ar: string
  image_url: string
  discount_percent: string
  is_active: boolean
}

function emptyOfferForm(): OfferForm {
  return {
    title_ar: '',
    subtitle_ar: '',
    badge_ar: '',
    image_url: '',
    discount_percent: '0',
    is_active: true,
  }
}

function fromOffer(row: Offer): OfferForm {
  return {
    title_ar: row.title_ar,
    subtitle_ar: row.subtitle_ar,
    badge_ar: row.badge_ar,
    image_url: row.image_url,
    discount_percent: String(row.discount_percent || 0),
    is_active: row.is_active,
  }
}

function mirrorAr(value: string): string {
  return value.trim()
}

export function ContentPage() {
  const { t } = useLanguage()
  const { push } = useToast()
  const { refreshSiteName } = useSiteBrand()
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
        site_name_ar: site.site_name_ar,
        brand_name_ar: site.brand_name_ar,
        hero_badge_ar: site.hero_badge_ar,
        hero_title_ar: site.hero_title_ar,
        hero_subtitle_ar: site.hero_subtitle_ar,
        hero_image_url: site.hero_image_url,
        about_title_ar: site.about_title_ar,
        about_body_ar: site.about_body_ar,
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

  const toSettingsPayload = useCallback((form: SettingsForm) => {
    const siteName = mirrorAr(form.site_name_ar) || DEFAULT_SITE_NAME_AR
    const brand = mirrorAr(form.brand_name_ar) || siteName
    const badge = mirrorAr(form.hero_badge_ar)
    const title = mirrorAr(form.hero_title_ar)
    const subtitle = mirrorAr(form.hero_subtitle_ar)
    const aboutTitle = mirrorAr(form.about_title_ar)
    const aboutBody = mirrorAr(form.about_body_ar)
    return {
      site_name_ar: siteName,
      brand_name_ar: brand,
      brand_name_en: 'RAMAQ',
      hero_badge_ar: badge,
      hero_badge_en: badge,
      hero_title_ar: title,
      hero_title_en: title,
      hero_subtitle_ar: subtitle,
      hero_subtitle_en: subtitle,
      hero_image_url: form.hero_image_url.trim(),
      about_title_ar: aboutTitle,
      about_title_en: aboutTitle,
      about_body_ar: aboutBody,
      about_body_en: aboutBody,
      about_image_url: form.about_image_url.trim(),
    }
  }, [])

  const handleSaveSettings = useCallback(async () => {
    if (!settings) return
    setSaving(true)
    try {
      await updateSiteSettings(toSettingsPayload(settings))
      push(t('content.saved'), 'success')
      setShowDefaultsHint(false)
      await refreshSiteName()
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setSaving(false)
    }
  }, [load, push, refreshSiteName, settings, t, toSettingsPayload])

  const handlePublishDefaults = useCallback(async () => {
    setPublishingDefaults(true)
    try {
      if (settings) {
        await updateSiteSettings(toSettingsPayload(settings))
      } else {
        await publishDefaultSiteContent()
      }
      push(t('content.saved'), 'success')
      setShowDefaultsHint(false)
      await refreshSiteName()
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setPublishingDefaults(false)
    }
  }, [load, push, refreshSiteName, settings, t, toSettingsPayload])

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
    const title = mirrorAr(offerForm.title_ar)
    if (!title) {
      push('عنوان العرض مطلوب', 'error')
      return
    }
    const subtitle = mirrorAr(offerForm.subtitle_ar)
    const badge = mirrorAr(offerForm.badge_ar)
    const payload: OfferInsert = {
      title_ar: title,
      title_en: title,
      subtitle_ar: subtitle,
      subtitle_en: subtitle,
      badge_ar: badge,
      badge_en: badge,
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
    <div className="space-y-4 overflow-x-hidden">
      {showDefaultsHint ? (
        <div className="panel border-brand/40 bg-brand-soft px-4 py-3 text-sm font-semibold text-ink">
          {t('content.defaultsHint')}
        </div>
      ) : null}

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('content.hero')}</h2>
        <p className="text-xs text-ink-soft">
          أدخل المحتوى بالعربية فقط — المتجر يترجم تلقائياً للزائر الإنجليزي
        </p>
        <TextField
          label={t('content.siteNameAr')}
          value={settings.site_name_ar}
          onChange={(e) => {
            const value = e.target.value
            patchSettings('site_name_ar', value)
            patchSettings('brand_name_ar', value)
          }}
          placeholder={t('content.siteNamePlaceholder')}
          hint={t('content.siteNameHint')}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="شارة الرئيسية"
            value={settings.hero_badge_ar}
            onChange={(e) => patchSettings('hero_badge_ar', e.target.value)}
          />
        </div>
        <TextField
          label="عنوان الرئيسية"
          value={settings.hero_title_ar}
          onChange={(e) => patchSettings('hero_title_ar', e.target.value)}
        />
        <TextAreaField
          label="نبذة الرئيسية"
          rows={3}
          value={settings.hero_subtitle_ar}
          onChange={(e) => patchSettings('hero_subtitle_ar', e.target.value)}
        />
        <ImageDropzone
          label="صورة الرئيسية"
          value={settings.hero_image_url || null}
          onChange={(url) => patchSettings('hero_image_url', url || '')}
          onUpload={uploadContentImage}
          disabled={saving || publishingDefaults}
        />
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('content.about')}</h2>
        <TextField
          label="عنوان من نحن"
          value={settings.about_title_ar}
          onChange={(e) => patchSettings('about_title_ar', e.target.value)}
        />
        <TextAreaField
          label="نص من نحن"
          rows={5}
          value={settings.about_body_ar}
          onChange={(e) => patchSettings('about_body_ar', e.target.value)}
        />
        <ImageDropzone
          label="صورة من نحن"
          value={settings.about_image_url || null}
          onChange={(url) => patchSettings('about_image_url', url || '')}
          onUpload={uploadContentImage}
          disabled={saving || publishingDefaults}
        />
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
          <EmptyBlock
            title={t('content.offers')}
            action={{ label: t('content.offerNew'), onClick: openOfferCreate }}
          />
        ) : (
          <div className="space-y-3">
            {offers.map((row) => {
              const title = row.title_ar || row.title_en
              return (
                <article
                  key={row.id}
                  className="rounded-lg border border-border-subtle bg-surface-muted p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold text-ink">{title}</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {row.subtitle_ar || '—'}
                        {row.discount_percent > 0
                          ? ` · ${row.discount_percent}%`
                          : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        className="min-h-10 px-2"
                        onClick={() => openOfferEdit(row)}
                      >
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
                      row.is_active
                        ? 'bg-brand text-canvas'
                        : 'border border-border-subtle bg-canvas text-ink-soft'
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
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setOfferModal(false)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-2xl border border-border-subtle bg-canvas p-4 shadow-panel sm:rounded-2xl">
            <h3 className="text-base font-extrabold text-ink">
              {editingOffer ? t('common.edit') : t('content.offerNew')}
            </h3>
            <TextField
              label="عنوان العرض"
              value={offerForm.title_ar}
              onChange={(e) =>
                setOfferForm((p) => ({ ...p, title_ar: e.target.value }))
              }
            />
            <TextField
              label="وصف مختصر"
              value={offerForm.subtitle_ar}
              onChange={(e) =>
                setOfferForm((p) => ({ ...p, subtitle_ar: e.target.value }))
              }
            />
            <TextField
              label="شارة العرض"
              value={offerForm.badge_ar}
              onChange={(e) =>
                setOfferForm((p) => ({ ...p, badge_ar: e.target.value }))
              }
            />
            <TextField
              label="نسبة الخصم %"
              className="tabular-nums"
              value={offerForm.discount_percent}
              onChange={(e) =>
                setOfferForm((p) => ({
                  ...p,
                  discount_percent: e.target.value,
                }))
              }
            />
            <ImageDropzone
              label="صورة العرض"
              value={offerForm.image_url || null}
              onChange={(url) =>
                setOfferForm((p) => ({ ...p, image_url: url || '' }))
              }
              onUpload={uploadOfferImage}
              disabled={savingOffer}
            />
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-brand)]"
                checked={offerForm.is_active}
                onChange={(e) =>
                  setOfferForm((p) => ({ ...p, is_active: e.target.checked }))
                }
              />
              {t('common.active')}
            </label>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                loading={savingOffer}
                onClick={() => void handleSaveOffer()}
              >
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
