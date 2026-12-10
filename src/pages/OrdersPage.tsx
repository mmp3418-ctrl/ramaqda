import { useCallback, useEffect, useMemo, useState } from 'react'
import { MapPin, PackageCheck, Plus, RefreshCw, Save } from 'lucide-react'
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
import { listOrders, updateOrderStatus } from '@/services/orderService'
import type {
  LibyaDeliveryZone,
  LibyaRegionKey,
  Order,
  OrderStatus,
} from '@/types/database'
import { LIBYA_REGIONS, ORDER_STATUSES } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { formatLyd, parseLydInput } from '@/utils/money'

type ZoneDraft = {
  delivery_fee: string
  is_active: boolean
  dirty: boolean
}

type RegionFilter = 'all' | LibyaRegionKey

type StatusFilter = 'all' | OrderStatus

type NewCityForm = {
  regionKey: LibyaRegionKey
  city_ar: string
  city_en: string
  delivery_fee: string
}

function emptyNewCity(): NewCityForm {
  return {
    regionKey: 'western',
    city_ar: '',
    city_en: '',
    delivery_fee: '0',
  }
}

function regionMeta(regionKey: LibyaRegionKey) {
  return LIBYA_REGIONS.find((r) => r.key === regionKey) ?? LIBYA_REGIONS[0]
}

function matchRegion(
  zone: LibyaDeliveryZone,
  regionKey: LibyaRegionKey,
): boolean {
  const meta = regionMeta(regionKey)
  return zone.region_ar === meta.region_ar || zone.region_en === meta.region_en
}

function statusTone(status: OrderStatus): string {
  switch (status) {
    case 'pending_review':
      return 'bg-warning/15 text-warning border-warning/30'
    case 'preparing':
      return 'bg-brand-soft text-brand-dark border-brand/30'
    case 'out_for_delivery':
      return 'bg-[#2f6fed]/12 text-[#2f6fed] border-[#2f6fed]/30'
    case 'delivered':
      return 'bg-success/15 text-success border-success/30'
    default:
      return 'bg-surface-muted text-ink-soft border-border-subtle'
  }
}

export function OrdersPage() {
  const { t, locale } = useLanguage()
  const { push } = useToast()

  const [zones, setZones] = useState<LibyaDeliveryZone[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [drafts, setDrafts] = useState<Record<string, ZoneDraft>>({})
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all')
  const [zoneQuery, setZoneQuery] = useState('')
  const [savingZoneId, setSavingZoneId] = useState<string | null>(null)
  const [bulkSaving, setBulkSaving] = useState(false)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [orderQuery, setOrderQuery] = useState('')
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null)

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
      const [zoneRows, orderRows] = await Promise.all([
        listDeliveryZones(),
        listOrders(),
      ])
      setZones(zoneRows)
      setOrders(orderRows)
      setDrafts(buildDrafts(zoneRows))
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [buildDrafts, t])

  useEffect(() => {
    void load()
  }, [load])

  const statusLabel = useCallback(
    (status: OrderStatus) => {
      switch (status) {
        case 'pending_review':
          return t('orders.status.pending_review')
        case 'preparing':
          return t('orders.status.preparing')
        case 'out_for_delivery':
          return t('orders.status.out_for_delivery')
        case 'delivered':
          return t('orders.status.delivered')
        default:
          return status
      }
    },
    [t],
  )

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
      if (regionFilter !== 'all' && !matchRegion(zone, regionFilter)) {
        return false
      }
      if (!q) return true
      const hay = `${zone.city_ar} ${zone.city_en} ${zone.region_ar} ${zone.region_en}`.toLowerCase()
      return hay.includes(q)
    })
  }, [zones, regionFilter, zoneQuery])

  const dirtyCount = useMemo(
    () => Object.values(drafts).filter((d) => d.dirty).length,
    [drafts],
  )

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (!q) return true
      const hay = `${order.order_code} ${order.customer_name} ${order.customer_phone} ${order.city_ar} ${order.city_en}`.toLowerCase()
      return hay.includes(q)
    })
  }, [orders, statusFilter, orderQuery])

  const orderCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: orders.length,
      pending_review: 0,
      preparing: 0,
      out_for_delivery: 0,
      delivered: 0,
    }
    for (const order of orders) {
      counts[order.status] += 1
    }
    return counts
  }, [orders])

  const isDraftDirty = useCallback(
    (zone: LibyaDeliveryZone, draft: Pick<ZoneDraft, 'delivery_fee' | 'is_active'>) => {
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
        return {
          ...prev,
          [id]: { ...next, dirty: isDraftDirty(zone, next) },
        }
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
        return {
          ...prev,
          [id]: { ...next, dirty: isDraftDirty(zone, next) },
        }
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
        const updated = await updateDeliveryZone(id, {
          delivery_fee: fee,
          is_active: draft.is_active,
        })
        setZones((prev) => prev.map((z) => (z.id === id ? updated : z)))
        setDrafts((prev) => ({
          ...prev,
          [id]: {
            delivery_fee: String(updated.delivery_fee),
            is_active: updated.is_active,
            dirty: false,
          },
        }))
        push(t('orders.zoneSaved'), 'success')
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setSavingZoneId(null)
      }
    },
    [drafts, push, t],
  )

  const saveAllDirty = useCallback(async () => {
    const pending = Object.entries(drafts).filter(([, d]) => d.dirty)
    if (pending.length === 0) return
    setBulkSaving(true)
    try {
      const updatedRows: LibyaDeliveryZone[] = []
      for (const [id, draft] of pending) {
        const fee = parseLydInput(draft.delivery_fee)
        if (fee == null) {
          throw new Error(t('orders.invalidFee'))
        }
        const updated = await updateDeliveryZone(id, {
          delivery_fee: fee,
          is_active: draft.is_active,
        })
        updatedRows.push(updated)
      }
      setZones((prev) => {
        const map = new Map(updatedRows.map((z) => [z.id, z]))
        return prev.map((z) => map.get(z.id) ?? z)
      })
      setDrafts((prev) => {
        const next = { ...prev }
        for (const row of updatedRows) {
          next[row.id] = {
            delivery_fee: String(row.delivery_fee),
            is_active: row.is_active,
            dirty: false,
          }
        }
        return next
      })
      push(t('orders.zonesBulkSaved'), 'success')
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setBulkSaving(false)
    }
  }, [drafts, push, t])

  const handleCreateCity = useCallback(async () => {
    const fee = parseLydInput(newCity.delivery_fee || '0')
    if (!newCity.city_ar.trim() || !newCity.city_en.trim()) {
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
      const created = await createDeliveryZone({
        zone_key: '',
        region_ar: meta.region_ar,
        region_en: meta.region_en,
        city_ar: newCity.city_ar.trim(),
        city_en: newCity.city_en.trim(),
        delivery_fee: fee,
        is_active: true,
        sort_order: maxSort + 1,
      })
      setZones((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order))
      setDrafts((prev) => ({
        ...prev,
        [created.id]: {
          delivery_fee: String(created.delivery_fee),
          is_active: created.is_active,
          dirty: false,
        },
      }))
      setNewCity(emptyNewCity())
      setNewCityOpen(false)
      push(t('orders.cityAdded'), 'success')
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setCreatingCity(false)
    }
  }, [newCity, push, t, zones])

  const handleStatusChange = useCallback(
    async (order: Order, status: OrderStatus) => {
      if (order.status === status) return
      setBusyOrderId(order.id)
      try {
        const updated = await updateOrderStatus(order.id, status)
        setOrders((prev) =>
          prev.map((row) => (row.id === order.id ? updated : row)),
        )
        push(t('orders.statusUpdated'), 'success')
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setBusyOrderId(null)
      }
    },
    [push, t],
  )

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-6 overflow-x-hidden">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle bg-gradient-to-l from-brand/15 via-brand-soft/60 to-transparent px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-dark">رمق · RAMAQ</p>
            <h2 className="mt-1 text-lg font-extrabold text-ink sm:text-xl">
              {t('orders.zonesTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{t('orders.zonesSubtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => void load()}
              className="min-h-10 px-3"
            >
              <RefreshCw className="size-4" />
              {t('common.retry')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setNewCityOpen((v) => !v)}
              className="min-h-10 px-3"
            >
              <Plus className="size-4" />
              {t('orders.addCity')}
            </Button>
            <Button
              onClick={() => void saveAllDirty()}
              loading={bulkSaving}
              disabled={dirtyCount === 0}
              className="min-h-10 px-3"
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
                className={`min-h-10 rounded-md px-3 text-xs font-bold transition duration-200 ${
                  regionFilter === 'all'
                    ? 'bg-brand text-canvas'
                    : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-surface-muted'
                }`}
              >
                {t('orders.allRegions')}
              </button>
              {LIBYA_REGIONS.map((region) => (
                <button
                  key={region.key}
                  type="button"
                  onClick={() => setRegionFilter(region.key)}
                  className={`min-h-10 rounded-md px-3 text-xs font-bold transition duration-200 ${
                    regionFilter === region.key
                      ? 'bg-brand text-canvas'
                      : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-surface-muted'
                  }`}
                >
                  {regionLabel(region.key)}
                </button>
              ))}
            </div>
          </div>

          {newCityOpen ? (
            <div className="rounded-lg border border-border-subtle bg-surface-muted/60 p-3 sm:p-4">
              <p className="mb-3 text-sm font-extrabold text-ink">
                {t('orders.addCity')}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                  label={t('orders.cityAr')}
                  value={newCity.city_ar}
                  onChange={(e) =>
                    setNewCity((prev) => ({ ...prev, city_ar: e.target.value }))
                  }
                />
                <TextField
                  label={t('orders.cityEn')}
                  value={newCity.city_en}
                  onChange={(e) =>
                    setNewCity((prev) => ({ ...prev, city_en: e.target.value }))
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
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  onClick={() => void handleCreateCity()}
                  loading={creatingCity}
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
                const cityName = locale === 'ar' ? zone.city_ar : zone.city_en
                const regionName =
                  locale === 'ar' ? zone.region_ar : zone.region_en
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
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {cityName}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {regionName}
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
                          <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold text-ink">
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
                            className="min-h-11"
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

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle bg-gradient-to-l from-brand/10 via-transparent to-transparent px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-ink sm:text-xl">
              {t('orders.listTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{t('orders.listSubtitle')}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-xs font-bold text-brand-dark">
            <PackageCheck className="size-4" />
            {orderCounts.all} {t('orders.count')}
          </span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1">
              <TextField
                label={t('common.search')}
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder={t('orders.searchOrder')}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  'all',
                  ...ORDER_STATUSES,
                ] as StatusFilter[]
              ).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`min-h-10 rounded-md px-3 text-xs font-bold transition duration-200 ${
                    statusFilter === key
                      ? 'bg-brand text-canvas'
                      : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-surface-muted'
                  }`}
                >
                  {key === 'all'
                    ? `${t('orders.allStatuses')} (${orderCounts.all})`
                    : `${statusLabel(key)} (${orderCounts[key]})`}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyBlock
              title={t('orders.empty')}
              description={t('orders.emptyHint')}
            />
          ) : (
            <ul className="space-y-3">
              {filteredOrders.map((order) => {
                const city =
                  locale === 'ar'
                    ? order.city_ar || order.city_en
                    : order.city_en || order.city_ar
                const busy = busyOrderId === order.id
                return (
                  <li
                    key={order.id}
                    className="rounded-lg border border-border-subtle bg-canvas p-3 sm:p-4"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold tabular-nums text-ink">
                            {order.order_code}
                          </p>
                          <p className="mt-0.5 truncate text-sm font-bold text-ink">
                            {order.customer_name}
                          </p>
                          <p
                            className="mt-0.5 text-xs tabular-nums text-ink-soft"
                            dir="ltr"
                          >
                            {order.customer_phone}
                          </p>
                        </div>
                        <span
                          className={`inline-flex rounded-md border px-2.5 py-1 text-[11px] font-bold ${statusTone(order.status)}`}
                        >
                          {statusLabel(order.status)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <MetaChip
                          label={t('orders.city')}
                          value={city || '—'}
                        />
                        <MetaChip
                          label={t('orders.deliveryFee')}
                          value={formatLyd(order.delivery_fee, locale)}
                        />
                        <MetaChip
                          label={t('orders.total')}
                          value={formatLyd(order.total_amount, locale)}
                        />
                        <MetaChip
                          label={t('orders.items')}
                          value={String(
                            order.items.reduce((sum, item) => sum + item.qty, 0),
                          )}
                        />
                      </div>

                      {order.items.length > 0 ? (
                        <ul className="space-y-1.5 rounded-md border border-border-subtle bg-surface-muted/50 p-2.5">
                          {order.items.map((item, idx) => {
                            const name =
                              locale === 'ar'
                                ? item.name_ar || item.name_en
                                : item.name_en || item.name_ar
                            return (
                              <li
                                key={`${order.id}-item-${idx}`}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="min-w-0 truncate font-semibold text-ink">
                                  {name || '—'}
                                </span>
                                <span className="shrink-0 tabular-nums text-ink-soft">
                                  ×{item.qty} · {formatLyd(item.price, locale)}
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      ) : null}

                      <div>
                        <p className="mb-2 text-xs font-bold text-muted">
                          {t('orders.changeStatus')}
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {ORDER_STATUSES.map((status) => {
                            const active = order.status === status
                            return (
                              <button
                                key={status}
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleStatusChange(order, status)
                                }
                                className={`min-h-11 rounded-md px-2 text-xs font-bold transition duration-200 disabled:cursor-wait disabled:opacity-60 ${
                                  active
                                    ? 'bg-brand text-canvas shadow-sm'
                                    : 'border border-border-subtle bg-canvas text-ink-soft hover:bg-brand-soft hover:text-ink'
                                }`}
                              >
                                {busy && !active ? (
                                  <span className="inline-block size-3 animate-spin rounded-full border-2 border-current border-e-transparent" />
                                ) : null}
                                {statusLabel(status)}
                              </button>
                            )
                          })}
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

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border border-border-subtle bg-surface-muted/70 px-2.5 py-2">
      <p className="text-[10px] font-bold text-muted">{label}</p>
      <p className="mt-0.5 truncate text-xs font-extrabold tabular-nums text-ink">
        {value}
      </p>
    </div>
  )
}

function roundSafe(value: number): number {
  return Math.round(value * 100) / 100
}
