import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, PackageCheck, Printer, Trash2 } from 'lucide-react'
import { ReceiptDocument } from '@/components/receipt/ReceiptDocument'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import { deleteOrder, listOrders, updateOrderStatus } from '@/services/orderService'
import { getPrinterSettings } from '@/services/printerService'
import { getSiteSettings } from '@/services/settingsService'
import type { Order, OrderStatus, PrinterSettings, SiteSettings } from '@/types/database'
import { ORDER_STATUSES } from '@/types/database'
import { friendlyError } from '@/utils/errors'
import { formatLyd } from '@/utils/money'
import {
  buildReceiptPayload,
  printOrderReceipt,
  type ReceiptPayload,
} from '@/utils/receiptPrint'

type StatusFilter = 'all' | OrderStatus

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
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [orderQuery, setOrderQuery] = useState('')
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null)
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null)
  const [previewPayload, setPreviewPayload] = useState<ReceiptPayload | null>(
    null,
  )
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Order | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [printer, setPrinter] = useState<PrinterSettings | null>(null)
  const [site, setSite] = useState<Pick<
    SiteSettings,
    'site_name_ar' | 'brand_name_ar'
  > | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [orderRows, printerRow, siteRow] = await Promise.all([
        listOrders(),
        getPrinterSettings().catch(() => null),
        getSiteSettings().catch(() => null),
      ])
      setOrders(orderRows)
      setPrinter(printerRow)
      setSite(
        siteRow
          ? {
              site_name_ar: siteRow.site_name_ar,
              brand_name_ar: siteRow.brand_name_ar,
            }
          : null,
      )
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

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

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (!q) return true
      const hay =
        `${order.order_code} ${order.customer_name} ${order.customer_phone} ${order.city_ar} ${order.city_en}`.toLowerCase()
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
    for (const order of orders) counts[order.status] += 1
    return counts
  }, [orders])

  const handleStatusChange = useCallback(
    async (order: Order, status: OrderStatus) => {
      if (order.status === status) return
      setBusyOrderId(order.id)
      try {
        await updateOrderStatus(order.id, status)
        push(t('orders.statusUpdated'), 'success')
        await load()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      } finally {
        setBusyOrderId(null)
      }
    },
    [load, push, t],
  )

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await deleteOrder(pendingDelete.id)
      push(t('orders.deleted'), 'success')
      setPendingDelete(null)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
      await load()
    } finally {
      setDeleting(false)
    }
  }, [load, pendingDelete, push, t])

  const openReceiptPreview = useCallback(
    async (order: Order) => {
      setPrintingOrderId(order.id)
      try {
        const settings = printer ?? (await getPrinterSettings())
        if (!printer) setPrinter(settings)
        const payload = buildReceiptPayload(order, settings, site)
        setPreviewOrder(order)
        setPreviewPayload(payload)
      } catch (err) {
        push(friendlyError(err, t('orders.printFailed')), 'error')
      } finally {
        setPrintingOrderId(null)
      }
    },
    [printer, push, site, t],
  )

  const closeReceiptPreview = useCallback(() => {
    setPreviewPayload(null)
    setPreviewOrder(null)
  }, [])

  const confirmPrintReceipt = useCallback(async () => {
    if (!previewOrder) return
    setPrintingOrderId(previewOrder.id)
    try {
      const settings = printer ?? (await getPrinterSettings())
      if (!printer) setPrinter(settings)
      const result = await printOrderReceipt(previewOrder, settings, site)
      push(result.message, result.ok ? 'success' : 'error')
      if (result.ok) closeReceiptPreview()
    } catch (err) {
      push(friendlyError(err, t('orders.printFailed')), 'error')
    } finally {
      setPrintingOrderId(null)
    }
  }, [closeReceiptPreview, previewOrder, printer, push, site, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-4 overflow-x-hidden">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle bg-gradient-to-l from-brand/15 via-brand-soft/50 to-transparent px-4 py-4 sm:px-5">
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
              {(['all', ...ORDER_STATUSES] as StatusFilter[]).map((key) => (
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
                const city = order.city_ar || order.city_en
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-md border px-2.5 py-1 text-[11px] font-bold ${statusTone(order.status)}`}
                          >
                            {statusLabel(order.status)}
                          </span>
                          <Button
                            variant="secondary"
                            className="min-h-10 px-2.5"
                            loading={printingOrderId === order.id}
                            onClick={() => void openReceiptPreview(order)}
                          >
                            <Eye className="size-4" />
                            {t('orders.printReceipt')}
                          </Button>
                          <Button
                            variant="ghost"
                            className="min-h-10 px-2 text-danger"
                            onClick={() => setPendingDelete(order)}
                          >
                            <Trash2 className="size-4" />
                            {t('orders.delete')}
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <MetaChip label={t('orders.city')} value={city || '—'} />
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
                            const name = item.name_ar || item.name_en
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

      {previewPayload ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={closeReceiptPreview}
            aria-label={t('common.cancel')}
          />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-canvas shadow-panel sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-ink">
                  {t('orders.receiptPreview')}
                </h3>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {t('orders.receiptPreviewHint')}
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand-dark tabular-nums">
                {previewPayload.paper_width}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-surface-muted px-3 py-4">
              <ReceiptDocument payload={previewPayload} mode="preview" />
            </div>
            <div className="flex flex-col gap-2 border-t border-border-subtle p-4 sm:flex-row">
              <Button
                className="flex-1"
                loading={printingOrderId === previewOrder?.id}
                onClick={() => void confirmPrintReceipt()}
              >
                <Printer className="size-4" />
                {t('orders.confirmPrint')}
              </Button>
              <Button
                variant="secondary"
                disabled={printingOrderId === previewOrder?.id}
                onClick={closeReceiptPreview}
              >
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
            <h3 className="text-base font-extrabold text-ink">
              {t('orders.delete')}
            </h3>
            <p className="mt-2 text-sm text-ink-soft">
              {t('orders.confirmDelete')} ({pendingDelete.order_code})
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                loading={deleting}
                className="flex-1"
                onClick={() => void handleDelete()}
              >
                {t('orders.delete')}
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
