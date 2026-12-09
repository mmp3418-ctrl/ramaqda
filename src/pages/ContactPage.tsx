import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import { getSiteSettings, updateSiteSettings } from '@/services/settingsService'
import {
  createSocialLink,
  deleteSocialLink,
  listSocialLinks,
  updateSocialLink,
} from '@/services/socialService'
import type { SiteSettings, SocialLink } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { parseIntInput } from '@/utils/money'

type ContactFields = Pick<
  SiteSettings,
  | 'whatsapp_number'
  | 'contact_phone'
  | 'contact_email'
  | 'contact_address_ar'
  | 'contact_address_en'
>

export function ContactPage() {
  const { t } = useLanguage()
  const { push } = useToast()
  const [settings, setSettings] = useState<SiteSettings | null>(null)
  const [contact, setContact] = useState<ContactFields | null>(null)
  const [links, setLinks] = useState<SocialLink[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftLinks, setDraftLinks] = useState<SocialLink[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [site, social] = await Promise.all([
        getSiteSettings(),
        listSocialLinks(),
      ])
      setSettings(site)
      setContact({
        whatsapp_number: site.whatsapp_number,
        contact_phone: site.contact_phone,
        contact_email: site.contact_email,
        contact_address_ar: site.contact_address_ar,
        contact_address_en: site.contact_address_en,
      })
      setLinks(social)
      setDraftLinks(structuredClone(social))
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const patchContact = useCallback(
    <K extends keyof ContactFields>(key: K, value: ContactFields[K]) => {
      setContact((prev) => (prev ? { ...prev, [key]: value } : prev))
    },
    [],
  )

  const patchLink = useCallback(
    (index: number, patch: Partial<SocialLink>) => {
      setDraftLinks((prev) => {
        const next = [...prev]
        next[index] = { ...next[index], ...patch }
        return next
      })
    },
    [],
  )

  const addLink = useCallback(() => {
    setDraftLinks((prev) => [
      ...prev,
      {
        id: `new_${Date.now()}`,
        platform: 'other',
        label_ar: 'رابط جديد',
        label_en: 'New link',
        value_or_url: '',
        is_active: true,
        sort_order: prev.length + 1,
        created_at: '',
      },
    ])
  }, [])

  const handleSave = useCallback(async () => {
    if (!settings || !contact) return
    setSaving(true)
    try {
      await updateSiteSettings({
        brand_name_ar: settings.brand_name_ar,
        brand_name_en: settings.brand_name_en,
        hero_badge_ar: settings.hero_badge_ar,
        hero_badge_en: settings.hero_badge_en,
        hero_title_ar: settings.hero_title_ar,
        hero_title_en: settings.hero_title_en,
        hero_subtitle_ar: settings.hero_subtitle_ar,
        hero_subtitle_en: settings.hero_subtitle_en,
        hero_image_url: settings.hero_image_url,
        about_title_ar: settings.about_title_ar,
        about_title_en: settings.about_title_en,
        about_body_ar: settings.about_body_ar,
        about_body_en: settings.about_body_en,
        about_image_url: settings.about_image_url,
        whatsapp_number: contact.whatsapp_number.trim() || '0910594676',
        contact_phone: contact.contact_phone.trim() || '0910594676',
        contact_email: contact.contact_email.trim(),
        contact_address_ar: contact.contact_address_ar.trim(),
        contact_address_en: contact.contact_address_en.trim(),
      })

      const existingIds = new Set(links.map((l) => l.id))
      const draftIds = new Set(draftLinks.map((l) => l.id))

      for (const old of links) {
        if (!draftIds.has(old.id)) {
          await deleteSocialLink(old.id)
        }
      }

      for (const link of draftLinks) {
        const payload = {
          platform: link.platform.trim().toLowerCase() || 'other',
          label_ar: link.label_ar.trim(),
          label_en: link.label_en.trim(),
          value_or_url: link.value_or_url.trim(),
          is_active: link.is_active,
          sort_order: parseIntInput(String(link.sort_order)) ?? 0,
        }
        if (!payload.value_or_url || !payload.label_ar) {
          throw new Error('Each social link needs a label and URL/number')
        }
        if (existingIds.has(link.id) && !link.id.startsWith('new_')) {
          await updateSocialLink(link.id, payload)
        } else {
          await createSocialLink(payload)
        }
      }

      push(t('contact.saved'), 'success')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSaving(false)
    }
  }, [contact, draftLinks, links, load, push, settings, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!contact) return null

  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('contact.phones')}</h2>
        <p className="text-sm text-ink-soft">Default: 0910594676</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="WhatsApp"
            className="tabular-nums"
            inputMode="tel"
            value={contact.whatsapp_number}
            onChange={(e) => patchContact('whatsapp_number', e.target.value)}
          />
          <TextField
            label="Phone"
            className="tabular-nums"
            inputMode="tel"
            value={contact.contact_phone}
            onChange={(e) => patchContact('contact_phone', e.target.value)}
          />
          <TextField
            label="Email"
            value={contact.contact_email}
            onChange={(e) => patchContact('contact_email', e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Address AR"
            value={contact.contact_address_ar}
            onChange={(e) => patchContact('contact_address_ar', e.target.value)}
          />
          <TextField
            label="Address EN"
            value={contact.contact_address_en}
            onChange={(e) => patchContact('contact_address_en', e.target.value)}
          />
        </div>
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-ink">{t('contact.social')}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Facebook / TikTok / WhatsApp defaults are preloaded.
            </p>
          </div>
          <Button variant="secondary" onClick={addLink}>
            <Plus className="size-4" />
            {t('contact.linkNew')}
          </Button>
        </div>

        <div className="space-y-3">
          {draftLinks.map((item, index) => (
            <div
              key={item.id}
              className="rounded-lg border border-border-subtle bg-surface-muted p-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField
                  label="Label AR"
                  value={item.label_ar}
                  onChange={(e) => patchLink(index, { label_ar: e.target.value })}
                />
                <TextField
                  label="Label EN"
                  value={item.label_en}
                  onChange={(e) => patchLink(index, { label_en: e.target.value })}
                />
                <TextField
                  label="Platform"
                  value={item.platform}
                  onChange={(e) => patchLink(index, { platform: e.target.value })}
                  placeholder="facebook / tiktok / whatsapp / instagram"
                />
                <TextField
                  label="Sort"
                  className="tabular-nums"
                  value={String(item.sort_order)}
                  onChange={(e) =>
                    patchLink(index, {
                      sort_order: parseIntInput(e.target.value) ?? 0,
                    })
                  }
                />
              </div>
              <div className="mt-3">
                <TextField
                  label="URL / Number"
                  value={item.value_or_url}
                  onChange={(e) =>
                    patchLink(index, { value_or_url: e.target.value })
                  }
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-canvas px-3 text-sm font-bold">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-brand)]"
                    checked={item.is_active}
                    onChange={(e) =>
                      patchLink(index, { is_active: e.target.checked })
                    }
                  />
                  {t('common.active')}
                </label>
                <Button
                  variant="ghost"
                  className="text-danger"
                  onClick={() =>
                    setDraftLinks((prev) => prev.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 className="size-4" />
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          ))}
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
