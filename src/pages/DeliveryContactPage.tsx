import { useCallback, useEffect, useMemo, useState } from 'react'
import { MapPin, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  createDeliveryZone,
  listDeliveryZones,
  updateDeliveryZone,
} from '@/services/deliveryZoneService'
import { getSiteSettings, updateSiteSettings } from '@/services/settingsService'
import {
  createSocialLink,
  deleteSocialLink,
  listSocialLinks,
  updateSocialLink,
} from '@/services/socialService'
import type {
  LibyaDeliveryZone,
  LibyaRegionKey,
  SiteSettings,
  SocialLink,
} from '@/types/database'
import { LIBYA_REGIONS } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { parseIntInput, parseLydInput } from '@/utils/money'

type ZoneDraft = {
  delivery_fee: string
  is_active: boolean
  dirty: boolean
}

type RegionFilter = 'all' | LibyaRegionKey

type ContactFields = Pick<
  SiteSettings,
  'whatsapp_number' | 'contact_phone' | 'contact_email' | 'contact_address_ar'
>

type NewCityForm = {
  regionKey: LibyaRegionKey
  city_ar: string
  delivery_fee: string
}

function emptyNewCity(): NewCityForm {
  return { regionKey: 'western', city_ar: '', delivery_fee: '0' }
}

function regionMeta(regionKey: LibyaRegionKey) {
  return LIBYA_REGIONS.find((r) => r.key === regionKey) ?? LIBYA_REGIONS[0]
}

function matchRegion(zone: LibyaDeliveryZone, regionKey: LibyaRegionKey) {
  const meta = regionMeta(regionKey)
  return zone.region_ar === meta.region_ar || zone.region_en === meta.region_en
}

function roundSafe(value: number): number {
  return Math.round(value * 100) / 100
}

export function DeliveryContactPage() {
  const { t, locale } = useLanguage()
  const { push } = useToast()

  const [zones, setZones] = useState<LibyaDeliveryZone[]>([])
  const [settings, setSettings] = useState<SiteSettings | null>(null)
  const [contact, setContact] = useState<ContactFields | null>(null)
  const [links, setLinks] = useState<SocialLink[]>([])
  const [draftLinks, setDraftLinks] = useState<SocialLink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingContact, setSavingContact] = useState(false)

  const [drafts, setDrafts] = useState<Record<string, ZoneDraft>>({})
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all')
  const [zoneQuery, setZoneQuery] = useState('')
  const [savingZoneId, setSavingZoneId] = useState<string | null>(null)
  const [bulkSaving, setBulkSaving] = useState(false)
  const [newCityOpen, setNewCityOpen] = useState(false)
  const [newCity, setNewCity] = useState<NewCityForm>(emptyNewCity)
  const [creatingCity, setCreatingCity] = useState(false)

  const buildDrafts = useCallback((rows: LibyaDeliveryZone[]) => {
    const next: Record<string, ZoneDraft> = {}
    for (const row of rows) {
      next[row.id] = {
        delivery_fee: String(row.delivery_fee),
        is_active: row.is_active,
        dirty: false,
      }
    }
    return next
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [zoneRows, site, social] = await Promise.all([
        listDeliveryZones(),
        getSiteSettings(),
        listSocialLinks(),
      ])
      setZones(zoneRows)
      setDrafts(buildDrafts(zoneRows))
      setSettings(site)
      setContact({
        whatsapp_number: site.whatsapp_number || '0910594676',
        contact_phone: site.contact_phone || '0910594676',
        contact_email: site.contact_email,
        contact_address_ar: site.contact_address_ar,
      })
      setLinks(social)
      setDraftLinks(structuredClone(social))
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [buildDrafts, t])

  useEffect(() => {
    void load()
  }, [load])

  const regionLabel = useCallback(
    (regionKey: LibyaRegionKey) => {
      const meta = regionMeta(regionKey)
      return locale === 'ar' ? meta.region_ar : meta.region_en
    },
    [locale],
  )

  const filteredZones = useMemo(() => {
    const q = zoneQuery.trim().toLowerCase()
    return zones.filter((zone) => {
      if (regionFilter !== 'all' && !matchRegion(zone, regionFilter)) return false
      if (!q) return true
      const hay =
        `${zone.city_ar} ${zone.city_en} ${zone.region_ar} ${zone.region_en}`.toLowerCase()
      return hay.includes(q)
    })
  }, [zones, regionFilter, zoneQuery])

  const dirtyCount = useMemo(
    () => Object.values(drafts).filter((d) => d.dirty).length,
    [drafts],
  )

  const isDraftDirty = useCallback(
    (
      zone: LibyaDeliveryZone,
      draft: Pick<ZoneDraft, 'delivery_fee' | 'is_active'>,
    ) => {
      const feeNum = parseLydInput(draft.delivery_fee)
      const feeChanged =
        feeNum == null || feeNum !== roundSafe(zone.delivery_fee)
      return feeChanged || draft.is_active !== zone.is_active
    },
    [],
  )

  const setDraftFee = useCallback(
    (id: string, value: string) => {
      setDrafts((prev) => {
        const current = prev[id]
        const zone = zones.find((z) => z.id === id)
        if (!current || !zone) return prev
        const next = { ...current, delivery_fee: value }
        return { ...prev, [id]: { ...next, dirty: isDraftDirty(zone, next) } }
      })
    },
    [isDraftDirty, zones],
  )

  const setDraftActive = useCallback(
    (id: string, is_active: boolean) => {
      setDrafts((prev) => {
        const current = prev[id]
        const zone = zones.find((z) => z.id === id)
        if (!current || !zone) return prev
        const next = { ...current, is_active }
        return { ...prev, [id]: { ...next, dirty: isDraftDirty(zone, next) } }
      })
    },
    [isDraftDirty, zones],
  )

  const saveZone = useCallback(
    async (id: string) => {
      const draft = drafts[id]
      if (!draft) return
      const fee = parseLydInput(draft.delivery_fee)
      if (fee == null) {
        push(t('orders.invalidFee'), 'error')
        return
      }
      setSavingZoneId(id)
      try {
        await updateDeliveryZone(id, {
          delivery_fee: fee,
          is_active: draft.is_active,
        })
        push(t('orders.zoneSaved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setSavingZoneId(null)
      }
    },
    [drafts, load, push, t],
  )

  const saveAllDirty = useCallback(async () => {
    const pending = Object.entries(drafts).filter(([, d]) => d.dirty)
    if (pending.length === 0) return
    setBulkSaving(true)
    try {
      for (const [id, draft] of pending) {
        const fee = parseLydInput(draft.delivery_fee)
        if (fee == null) throw new Error(t('orders.invalidFee'))
        await updateDeliveryZone(id, {
          delivery_fee: fee,
          is_active: draft.is_active,
        })
      }
      push(t('orders.zonesBulkSaved'), 'success')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setBulkSaving(false)
    }
  }, [drafts, load, push, t])

  const handleCreateCity = useCallback(async () => {
    const fee = parseLydInput(newCity.delivery_fee || '0')
    const cityName = newCity.city_ar.trim()
    if (!cityName) {
      push(t('orders.cityRequired'), 'error')
      return
    }
    if (fee == null) {
      push(t('orders.invalidFee'), 'error')
      return
    }
    const meta = regionMeta(newCity.regionKey)
    setCreatingCity(true)
    try {
      const maxSort = zones.reduce((m, z) => Math.max(m, z.sort_order), 0)
      await createDeliveryZone({
        zone_key: '',
        region_ar: meta.region_ar,
        region_en: meta.region_en,
        city_ar: cityName,
        city_en: cityName,
        delivery_fee: fee,
        is_active: true,
        sort_order: maxSort + 1,
      })
      setNewCity(emptyNewCity())
      setNewCityOpen(false)
      push(t('orders.cityAdded'), 'success')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setCreatingCity(false)
    }
  }, [load, newCity, push, t, zones])

  const patchContact = useCallback(
    <K extends keyof ContactFields>(key: K, value: ContactFields[K]) => {
      setContact((prev) => (prev ? { ...prev, [key]: value } : prev))
    },
    [],
  )

  const patchLink = useCallback((index: number, patch: Partial<SocialLink>) => {
    setDraftLinks((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], ...patch }
      return next
    })
  }, [])

  const addLink = useCallback(() => {
    setDraftLinks((prev) => [
      ...prev,
      {
        id: `new_${Date.now()}`,
        platform: 'other',
        label_ar: 'رابط جديد',
        label_en: 'رابط جديد',
        value_or_url: '',
        is_active: true,
        sort_order: prev.length + 1,
        created_at: '',
      },
    ])
  }, [])

  const handleSaveContact = useCallback(async () => {
    if (!settings || !contact) return
    setSavingContact(true)
    try {
      const address = contact.contact_address_ar.trim()
      await updateSiteSettings({
        whatsapp_number: contact.whatsapp_number.trim() || '0910594676',
        contact_phone: contact.contact_phone.trim() || '0910594676',
        contact_email: contact.contact_email.trim(),
        contact_address_ar: address,
        contact_address_en: address,
      })

      const existingIds = new Set(links.map((l) => l.id))
      const draftIds = new Set(draftLinks.map((l) => l.id))

      for (const old of links) {
        if (!draftIds.has(old.id)) await deleteSocialLink(old.id)
      }

      for (const link of draftLinks) {
        const label = link.label_ar.trim()
        const payload = {
          platform: link.platform.trim().toLowerCase() || 'other',
          label_ar: label,
          label_en: label,
          value_or_url: link.value_or_url.trim(),
          is_active: link.is_active,
          sort_order: parseIntInput(String(link.sort_order)) ?? 0,
        }
        if (!payload.value_or_url || !payload.label_ar) {
          throw new Error('كل رابط يحتاج عنواناً ورابطاً أو رقماً صالحاً')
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
      await load()
    } finally {
      setSavingContact(false)
    }
  }, [contact, draftLinks, links, load, push, settings, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />
  if (!contact) return null

  return (
    <div className="space-y-6 overflow-x-hidden">
      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('contact.phones')}</h2>
        <p className="text-sm text-ink-soft">الافتراضي: 0910594676</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="واتساب"
            className="tabular-nums"
            inputMode="tel"
            value={contact.whatsapp_number}
            onChange={(e) => patchContact('whatsapp_number', e.target.value)}
          />
          <TextField
            label="الهاتف"
            className="tabular-nums"
            inputMode="tel"
            value={contact.contact_phone}
            onChange={(e) => patchContact('contact_phone', e.target.value)}
          />
          <TextField
            label="البريد الإلكتروني"
            value={contact.contact_email}
            onChange={(e) => patchContact('contact_email', e.target.value)}
          />
          <TextField
            label="العنوان"
            value={contact.contact_address_ar}
            onChange={(e) => patchContact('contact_address_ar', e.target.value)}
          />
        </div>
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-extrabold text-ink">{t('contact.social')}</h2>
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
                  label="عنوان الرابط"
                  value={item.label_ar}
                  onChange={(e) => patchLink(index, { label_ar: e.target.value })}
                />
                <TextField
                  label="المنصة"
                  value={item.platform}
                  onChange={(e) => patchLink(index, { platform: e.target.value })}
                />
                <TextField
                  label="الترتيب"
                  className="tabular-nums"
                  value={String(item.sort_order)}
                  onChange={(e) =>
                    patchLink(index, {
                      sort_order: parseIntInput(e.target.value) ?? 0,
                    })
                  }
                />
                <TextField
                  label="الرابط أو الرقم"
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
        <Button loading={savingContact} onClick={() => void handleSaveContact()}>
          {t('common.save')} — التواصل والسوشيال
        </Button>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle bg-gradient-to-l from-brand/15 via-brand-soft/60 to-transparent px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-ink sm:text-xl">
              {t('orders.zonesTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{t('orders.zonesSubtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              {t('common.retry')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setNewCityOpen((v) => !v)}
            >
              <Plus className="size-4" />
              {t('orders.addCity')}
            </Button>
            <Button
              onClick={() => void saveAllDirty()}
              loading={bulkSaving}
              disabled={dirtyCount === 0}
            >
              <Save className="size-4" />
              {t('orders.saveAll')}
              {dirtyCount > 0 ? ` (${dirtyCount})` : ''}
            </Button>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <TextField
                label={t('common.search')}
                value={zoneQuery}
                onChange={(e) => setZoneQuery(e.target.value)}
                placeholder={t('orders.searchCity')}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRegionFilter('all')}
                className={`min-h-10 rounded-md px-3 text-xs font-bold ${
                  regionFilter === 'all'
                    ? 'bg-brand text-canvas'
                    : 'border border-border-subtle bg-canvas text-ink-soft'
                }`}
              >
                {t('orders.allRegions')}
              </button>
              {LIBYA_REGIONS.map((region) => (
                <button
                  key={region.key}
                  type="button"
                  onClick={() => setRegionFilter(region.key)}
                  className={`min-h-10 rounded-md px-3 text-xs font-bold ${
                    regionFilter === region.key
                      ? 'bg-brand text-canvas'
                      : 'border border-border-subtle bg-canvas text-ink-soft'
                  }`}
                >
                  {regionLabel(region.key)}
                </button>
              ))}
            </div>
          </div>

          {newCityOpen ? (
            <div className="rounded-lg border border-border-subtle bg-surface-muted/60 p-3 sm:p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-bold text-ink">
                    {t('orders.region')}
                  </span>
                  <select
                    className="field-input"
                    value={newCity.regionKey}
                    onChange={(e) =>
                      setNewCity((prev) => ({
                        ...prev,
                        regionKey: e.target.value as LibyaRegionKey,
                      }))
                    }
                  >
                    {LIBYA_REGIONS.map((region) => (
                      <option key={region.key} value={region.key}>
                        {regionLabel(region.key)}
                      </option>
                    ))}
                  </select>
                </label>
                <TextField
                  label="اسم المدينة"
                  value={newCity.city_ar}
                  onChange={(e) =>
                    setNewCity((prev) => ({ ...prev, city_ar: e.target.value }))
                  }
                />
                <TextField
                  label={t('orders.deliveryFee')}
                  inputMode="decimal"
                  value={newCity.delivery_fee}
                  onChange={(e) =>
                    setNewCity((prev) => ({
                      ...prev,
                      delivery_fee: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  loading={creatingCity}
                  onClick={() => void handleCreateCity()}
                >
                  {t('common.add')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setNewCityOpen(false)
                    setNewCity(emptyNewCity())
                  }}
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : null}

          {filteredZones.length === 0 ? (
            <EmptyBlock
              title={t('orders.zonesEmpty')}
              description={t('orders.zonesEmptyHint')}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {filteredZones.map((zone) => {
                const draft = drafts[zone.id]
                if (!draft) return null
                return (
                  <li
                    key={zone.id}
                    className="rounded-lg border border-border-subtle bg-canvas p-3 sm:p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand-dark">
                        <MapPin className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <p className="truncate text-sm font-extrabold text-ink">
                            {zone.city_ar}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {zone.region_ar}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                          <TextField
                            label={t('orders.deliveryFee')}
                            inputMode="decimal"
                            value={draft.delivery_fee}
                            onChange={(e) =>
                              setDraftFee(zone.id, e.target.value)
                            }
                            className="tabular-nums"
                          />
                          <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
                            <input
                              type="checkbox"
                              className="size-4 accent-[var(--color-brand)]"
                              checked={draft.is_active}
                              onChange={(e) =>
                                setDraftActive(zone.id, e.target.checked)
                              }
                            />
                            {draft.is_active
                              ? t('common.active')
                              : t('common.inactive')}
                          </label>
                          <Button
                            onClick={() => void saveZone(zone.id)}
                            loading={savingZoneId === zone.id}
                            disabled={!draft.dirty && savingZoneId !== zone.id}
                          >
                            <Save className="size-4" />
                            {t('common.save')}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
