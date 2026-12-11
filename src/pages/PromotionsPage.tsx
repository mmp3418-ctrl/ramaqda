import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  createDiscountCode,
  deleteDiscountCode,
  listDiscountCodes,
  markDiscountCodeUsed,
  resetDiscountCodeUsage,
  updateDiscountCode,
} from '@/services/discountService'
import {
  awardPointsByPhone,
  getLoyaltySettings,
  listCustomerPointsSummaries,
  lookupLoyaltyByPhone,
  updateLoyaltySettings,
} from '@/services/loyaltyService'
import type {
  CustomerPointsSummary,
  DiscountCode,
  DiscountType,
  LoyaltyLedgerEntry,
  LoyaltySettings,
} from '@/types/database'
import { getDiscountBadgeState } from '@/utils/discountStatus'
import { friendlyError } from '@/utils/errors'
import { formatLyd, parseIntInput, parseLydInput } from '@/utils/money'

interface CodeForm {
  code: string
  discount_type: DiscountType
  discount_value: string
  min_order_amount: string
  is_published: boolean
  is_active: boolean
  expires_at: string
}

function emptyCodeForm(): CodeForm {
  return {
    code: '',
    discount_type: 'percent',
    discount_value: '',
    min_order_amount: '0',
    is_published: true,
    is_active: true,
    expires_at: '',
  }
}

function fromCode(row: DiscountCode): CodeForm {
  return {
    code: row.code,
    discount_type: row.discount_type,
    discount_value: String(row.discount_value),
    min_order_amount: String(row.min_order_amount || 0),
    is_published: row.is_published,
    is_active: row.is_active,
    expires_at: row.expires_at ? row.expires_at.slice(0, 10) : '',
  }
}

export function PromotionsPage() {
  const { t, locale } = useLanguage()
  const { push } = useToast()
  const [codes, setCodes] = useState<DiscountCode[]>([])
  const [loyalty, setLoyalty] = useState<LoyaltySettings | null>(null)
  const [summaries, setSummaries] = useState<CustomerPointsSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<DiscountCode | null>(null)
  const [form, setForm] = useState<CodeForm>(emptyCodeForm)
  const [savingCode, setSavingCode] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<DiscountCode | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyCodeId, setBusyCodeId] = useState<string | null>(null)

  const [minRedeem, setMinRedeem] = useState('500')
  const [lydPer100, setLydPer100] = useState('5')
  const [pointsPer10, setPointsPer10] = useState('1')
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(true)
  const [savingLoyalty, setSavingLoyalty] = useState(false)

  const [lookupPhone, setLookupPhone] = useState('')
  const [lookupBusy, setLookupBusy] = useState(false)
  const [lookupTried, setLookupTried] = useState(false)
  const [lookupEntries, setLookupEntries] = useState<LoyaltyLedgerEntry[]>([])
  const [lookupSummary, setLookupSummary] = useState<CustomerPointsSummary | null>(
    null,
  )

  const [awardPhone, setAwardPhone] = useState('')
  const [awardName, setAwardName] = useState('')
  const [awardPoints, setAwardPoints] = useState('')
  const [awardReason, setAwardReason] = useState('')
  const [awardBusy, setAwardBusy] = useState(false)
  const [awardResult, setAwardResult] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [discountRows, loyaltyRow, pointRows] = await Promise.all([
        listDiscountCodes(),
        getLoyaltySettings(),
        listCustomerPointsSummaries(),
      ])
      setCodes(discountRows)
      setLoyalty(loyaltyRow)
      setSummaries(pointRows)
      setMinRedeem(String(loyaltyRow.min_redeem_points))
      setLydPer100(String(loyaltyRow.lyd_per_100_points))
      setPointsPer10(String(loyaltyRow.points_per_10_lyd))
      setLoyaltyEnabled(loyaltyRow.is_enabled)
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const publishedCount = useMemo(
    () =>
      codes.filter((c) => getDiscountBadgeState(c) === 'available').length,
    [codes],
  )

  const badgeLabel = useCallback(
    (code: DiscountCode) => {
      const state = getDiscountBadgeState(code)
      if (state === 'available') return t('promotions.codeAvailable')
      if (state === 'used_or_expired') return t('promotions.codeUsedExpired')
      return t('promotions.codeUnpublished')
    },
    [t],
  )

  const badgeClass = useCallback((code: DiscountCode) => {
    const state = getDiscountBadgeState(code)
    if (state === 'available') return 'bg-brand text-canvas'
    if (state === 'used_or_expired') return 'bg-danger/90 text-canvas'
    return 'border border-border-subtle bg-canvas text-ink-soft'
  }, [])

  const handleSaveCode = useCallback(async () => {
    const value = parseLydInput(form.discount_value)
    const minOrder = parseLydInput(form.min_order_amount || '0')
    if (!form.code.trim() || value === null || minOrder === null) {
      push(t('products.invalidPrice'), 'error')
      return
    }
    setSavingCode(true)
    try {
      const payload = {
        code: form.code,
        discount_type: form.discount_type,
        discount_value: value,
        min_order_amount: minOrder,
        is_published: form.is_published,
        is_active: form.is_active,
        expires_at: form.expires_at
          ? new Date(`${form.expires_at}T23:59:59`).toISOString()
          : null,
      }
      if (editing) await updateDiscountCode(editing.id, payload)
      else await createDiscountCode(payload)
      push(t('promotions.codeSaved'), 'success')
      setModalOpen(false)
      setEditing(null)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSavingCode(false)
    }
  }, [editing, form, load, push, t])

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await deleteDiscountCode(pendingDelete.id)
      push(t('promotions.codeDeleted'), 'success')
      setPendingDelete(null)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setDeleting(false)
    }
  }, [load, pendingDelete, push, t])

  const toggleFlags = useCallback(
    async (row: DiscountCode, key: 'is_active' | 'is_published') => {
      if (row.is_used || getDiscountBadgeState(row) === 'used_or_expired') {
        push(t('promotions.codeUsedExpired'), 'info')
        return
      }
      setBusyCodeId(row.id)
      try {
        await updateDiscountCode(row.id, { [key]: !row[key] })
        push(t('promotions.codeSaved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      } finally {
        setBusyCodeId(null)
      }
    },
    [load, push, t],
  )

  const handleMarkUsed = useCallback(
    async (row: DiscountCode) => {
      setBusyCodeId(row.id)
      try {
        await markDiscountCodeUsed(row.id)
        push(t('promotions.codeSaved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setBusyCodeId(null)
      }
    },
    [load, push, t],
  )

  const handleResetUsage = useCallback(
    async (row: DiscountCode) => {
      setBusyCodeId(row.id)
      try {
        await resetDiscountCodeUsage(row.id)
        push(t('promotions.codeSaved'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
      } finally {
        setBusyCodeId(null)
      }
    },
    [load, push, t],
  )

  const handleSaveLoyalty = useCallback(async () => {
    const min = parseIntInput(minRedeem)
    const lyd = parseLydInput(lydPer100)
    const pts = parseIntInput(pointsPer10)
    if (min === null || lyd === null || pts === null) {
      push(t('products.invalidPrice'), 'error')
      return
    }
    setSavingLoyalty(true)
    try {
      await updateLoyaltySettings({
        min_redeem_points: min,
        lyd_per_100_points: lyd,
        points_per_10_lyd: pts,
        is_enabled: loyaltyEnabled,
      })
      push(t('promotions.loyaltySaved'), 'success')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSavingLoyalty(false)
    }
  }, [load, loyaltyEnabled, lydPer100, minRedeem, pointsPer10, push, t])

  const handleLookup = useCallback(async () => {
    setLookupBusy(true)
    setLookupTried(true)
    try {
      const result = await lookupLoyaltyByPhone(lookupPhone)
      setLookupEntries(result.entries)
      setLookupSummary(result.summary)
      if (result.entries.length === 0) push(t('promotions.noPoints'), 'info')
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setLookupBusy(false)
    }
  }, [lookupPhone, push, t])

  const handleAwardPoints = useCallback(async () => {
    const cleaned = awardPoints.replace(/[^\d+-]/g, '').trim()
    const delta = Number.parseInt(cleaned, 10)
    if (!awardPhone.trim()) {
      push(t('promotions.awardPhoneRequired'), 'error')
      return
    }
    if (!Number.isFinite(delta) || delta === 0) {
      push(t('promotions.awardPointsInvalid'), 'error')
      return
    }
    setAwardBusy(true)
    setAwardResult(null)
    try {
      const result = await awardPointsByPhone({
        phone: awardPhone,
        customer_name: awardName,
        pointsDelta: delta,
        reason: awardReason,
      })
      const msg = t('promotions.awardSuccess')
        .replace('{delta}', String(result.delta))
        .replace('{balance}', String(result.points_balance))
        .replace('{phone}', result.phone)
      setAwardResult(msg)
      push(msg, 'success')
      setAwardPoints('')
      setAwardReason('')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setAwardBusy(false)
    }
  }, [awardName, awardPhone, awardPoints, awardReason, load, push, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-5">
      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-ink">{t('promotions.codes')}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {publishedCount} {t('promotions.codeAvailable')}
            </p>
          </div>
          <Button
            onClick={() => {
              setEditing(null)
              setForm(emptyCodeForm())
              setModalOpen(true)
            }}
          >
            <Plus className="size-4" />
            {t('promotions.codeNew')}
          </Button>
        </div>

        {codes.length === 0 ? (
          <EmptyBlock title={t('promotions.codes')} />
        ) : (
          <div className="space-y-3">
            {codes.map((row) => (
              <article
                key={row.id}
                className="rounded-lg border border-border-subtle bg-surface-muted p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-extrabold tracking-wide text-ink">
                      {row.code}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {row.discount_type === 'percent'
                        ? `${row.discount_value}%`
                        : formatLyd(row.discount_value, locale)}
                      {row.min_order_amount > 0
                        ? ` · ${formatLyd(row.min_order_amount, locale)}`
                        : ''}
                    </p>
                    {row.is_used || row.used_by_phone ? (
                      <p className="mt-1 text-xs text-muted">
                        {t('promotions.usedBy')}:{' '}
                        <span className="tabular-nums">
                          {row.used_by_phone || '—'}
                        </span>
                        {row.used_at
                          ? ` · ${new Date(row.used_at).toLocaleString(
                              locale === 'ar' ? 'ar-LY' : 'en-LY',
                            )}`
                          : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      className="min-h-10 px-2"
                      onClick={() => {
                        setEditing(row)
                        setForm(fromCode(row))
                        setModalOpen(true)
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-10 px-2 text-danger"
                      onClick={() => setPendingDelete(row)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <span
                    className={`inline-flex min-h-9 items-center rounded-md px-2.5 text-xs font-bold ${badgeClass(row)}`}
                  >
                    {badgeLabel(row)}
                  </span>
                  <button
                    type="button"
                    disabled={busyCodeId === row.id}
                    onClick={() => void toggleFlags(row, 'is_published')}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-bold disabled:opacity-60 ${
                      row.is_published
                        ? 'bg-brand-bright text-canvas'
                        : 'border border-border-subtle bg-canvas text-ink-soft'
                    }`}
                  >
                    {row.is_published ? t('common.published') : t('common.draft')}
                  </button>
                  <button
                    type="button"
                    disabled={busyCodeId === row.id}
                    onClick={() => void toggleFlags(row, 'is_active')}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-bold disabled:opacity-60 ${
                      row.is_active
                        ? 'bg-brand text-canvas'
                        : 'border border-border-subtle bg-canvas text-ink-soft'
                    }`}
                  >
                    {row.is_active ? t('common.active') : t('common.inactive')}
                  </button>
                  {!row.is_used ? (
                    <Button
                      variant="secondary"
                      className="min-h-9 px-2.5 text-xs"
                      loading={busyCodeId === row.id}
                      onClick={() => void handleMarkUsed(row)}
                    >
                      {t('promotions.markUsed')}
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      className="min-h-9 px-2.5 text-xs"
                      loading={busyCodeId === row.id}
                      onClick={() => void handleResetUsage(row)}
                    >
                      {t('promotions.resetUsage')}
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t('promotions.loyalty')}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextField
            label={t('promotions.minRedeem')}
            className="tabular-nums"
            value={minRedeem}
            onChange={(e) => setMinRedeem(e.target.value)}
            hint="مثال: 500"
          />
          <TextField
            label={t('promotions.lydPer100')}
            className="tabular-nums"
            value={lydPer100}
            onChange={(e) => setLydPer100(e.target.value)}
          />
          <TextField
            label={t('promotions.pointsPer10')}
            className="tabular-nums"
            value={pointsPer10}
            onChange={(e) => setPointsPer10(e.target.value)}
          />
        </div>
        <label className="flex min-h-11 w-fit items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
          <input
            type="checkbox"
            className="size-4 accent-[var(--color-brand)]"
            checked={loyaltyEnabled}
            onChange={(e) => setLoyaltyEnabled(e.target.checked)}
          />
          {t('promotions.loyaltyEnabled')}
        </label>
        {loyalty ? (
          <p className="text-xs text-muted">
            {new Date(loyalty.updated_at).toLocaleString(
              locale === 'ar' ? 'ar-LY' : 'en-LY',
            )}
          </p>
        ) : null}
        <Button loading={savingLoyalty} onClick={() => void handleSaveLoyalty()}>
          {t('common.save')}
        </Button>
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">
          {t('promotions.cumulative')}
        </h2>
        {summaries.length === 0 ? (
          <p className="text-sm text-ink-soft">{t('promotions.noPoints')}</p>
        ) : (
          <div className="space-y-2">
            {summaries.slice(0, 12).map((row) => (
              <div
                key={row.phone}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">
                    {row.customer_name || row.phone}
                  </p>
                  <p className="tabular-nums text-xs text-muted">{row.phone}</p>
                </div>
                <div className="text-end text-xs font-bold text-ink-soft">
                  <p>
                    {t('promotions.net')}:{' '}
                    <span className="tabular-nums text-brand-dark">{row.net}</span>
                  </p>
                  <p className="tabular-nums">
                    {t('promotions.earned')} {row.earned} · {t('promotions.redeemed')}{' '}
                    {row.redeemed} · {row.orders} {t('promotions.orders')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-extrabold text-ink">
            {t('promotions.awardTitle')}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{t('promotions.awardHint')}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label={t('promotions.awardPhone')}
            className="tabular-nums"
            inputMode="tel"
            value={awardPhone}
            onChange={(e) => setAwardPhone(e.target.value)}
            placeholder="0910..."
            dir="ltr"
          />
          <TextField
            label={t('promotions.awardName')}
            value={awardName}
            onChange={(e) => setAwardName(e.target.value)}
            placeholder={t('promotions.awardNamePlaceholder')}
          />
          <TextField
            label={t('promotions.awardPoints')}
            className="tabular-nums"
            inputMode="numeric"
            value={awardPoints}
            onChange={(e) => setAwardPoints(e.target.value)}
            placeholder={t('promotions.awardPointsPlaceholder')}
            hint={t('promotions.awardPointsHint')}
          />
          <TextField
            label={t('promotions.awardReason')}
            value={awardReason}
            onChange={(e) => setAwardReason(e.target.value)}
            placeholder={t('promotions.awardReasonPlaceholder')}
          />
        </div>
        {awardResult ? (
          <p className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm font-bold text-success">
            {awardResult}
          </p>
        ) : null}
        <Button loading={awardBusy} onClick={() => void handleAwardPoints()}>
          {t('promotions.awardSubmit')}
        </Button>
      </section>

      <section className="panel space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-extrabold text-ink">{t('promotions.lookup')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('promotions.lookupHint')}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              className="field-input ps-10 tabular-nums"
              placeholder="0910..."
              inputMode="tel"
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
            />
          </div>
          <Button loading={lookupBusy} onClick={() => void handleLookup()}>
            {t('common.search')}
          </Button>
        </div>

        {lookupTried ? (
          <div className="space-y-3">
            {lookupSummary ? (
              <div className="rounded-lg border border-brand/30 bg-brand-soft p-3 text-sm font-bold text-ink">
                <p className="tabular-nums">
                  {t('promotions.net')}: {lookupSummary.net}
                </p>
                <p className="mt-1 text-xs text-ink-soft tabular-nums">
                  {t('promotions.earned')} {lookupSummary.earned} ·{' '}
                  {t('promotions.redeemed')} {lookupSummary.redeemed} ·{' '}
                  {lookupSummary.orders} {t('promotions.orders')}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">{t('promotions.noPoints')}</p>
            )}
            {lookupEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-border-subtle bg-surface-muted p-3 text-sm"
              >
                <p className="font-bold text-ink">
                  {entry.customer_name || entry.customer_phone} · {entry.status}
                </p>
                <p className="mt-1 tabular-nums text-ink-soft">
                  +{entry.points_earned} / -{entry.points_redeemed} ·{' '}
                  {formatLyd(entry.order_subtotal, locale)}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {modalOpen ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md space-y-3 rounded-t-2xl border border-border-subtle bg-canvas p-4 shadow-panel sm:rounded-2xl">
            <h3 className="text-base font-extrabold text-ink">
              {editing ? t('common.edit') : t('promotions.codeNew')}
            </h3>
            <TextField
              label={locale === 'ar' ? 'الكود' : 'Code'}
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
            />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-ink">
                {locale === 'ar' ? 'نوع الخصم' : 'Discount type'}
              </span>
              <select
                className="field-input"
                value={form.discount_type}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    discount_type: e.target.value as DiscountType,
                  }))
                }
              >
                <option value="percent">
                  {locale === 'ar' ? 'نسبة مئوية' : 'Percent'}
                </option>
                <option value="fixed">
                  {locale === 'ar' ? 'قيمة ثابتة' : 'Fixed amount'}
                </option>
              </select>
            </label>
            <TextField
              label={locale === 'ar' ? 'قيمة الخصم' : 'Discount value'}
              className="tabular-nums"
              value={form.discount_value}
              onChange={(e) =>
                setForm((p) => ({ ...p, discount_value: e.target.value }))
              }
            />
            <TextField
              label={locale === 'ar' ? 'حد أدنى للطلب' : 'Minimum order'}
              className="tabular-nums"
              value={form.min_order_amount}
              onChange={(e) =>
                setForm((p) => ({ ...p, min_order_amount: e.target.value }))
              }
            />
            <TextField
              label={locale === 'ar' ? 'تاريخ الانتهاء' : 'Expires at'}
              type="date"
              value={form.expires_at}
              onChange={(e) =>
                setForm((p) => ({ ...p, expires_at: e.target.value }))
              }
            />
            <div className="flex flex-wrap gap-2">
              <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-brand)]"
                  checked={form.is_published}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_published: e.target.checked }))
                  }
                />
                {t('common.published')}
              </label>
              <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-brand)]"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_active: e.target.checked }))
                  }
                />
                {t('common.active')}
              </label>
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                loading={savingCode}
                onClick={() => void handleSaveCode()}
              >
                {t('common.save')}
              </Button>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingDelete ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setPendingDelete(null)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-border-subtle bg-canvas p-5 shadow-panel">
            <h3 className="text-base font-extrabold text-ink">{t('common.delete')}</h3>
            <p className="mt-2 text-sm text-ink-soft">{pendingDelete.code}</p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                className="flex-1"
                loading={deleting}
                onClick={() => void handleDelete()}
              >
                {t('common.delete')}
              </Button>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
