import type {
  Order,
  OrderStatus,
  PrinterSettings,
  SiteSettings,
} from '@/types/database'
import { normalizePhone } from '@/utils/phone'

export type ReceiptPayload = {
  store_name: string
  header_note: string
  footer_note: string
  paper_width: '80mm' | '58mm'
  order_code: string
  created_at: string
  date_label: string
  time_label: string
  status: OrderStatus
  status_label: string
  customer_name: string
  customer_phone: string
  city: string
  address: string
  delivery_fee: number
  items: Array<{
    name: string
    qty: number
    price: number
    line_total: number
  }>
  subtotal: number
  discount_amount: number
  total_amount: number
  points_earned: number
  points_redeemed: number
  applied_code: string
  notes: string
}

export type PrintReceiptResult = {
  mode: 'server' | 'browser'
  ok: boolean
  message: string
}

type ReceiptHostSetter = (payload: ReceiptPayload | null) => void

let receiptHostSetter: ReceiptHostSetter | null = null

/** ReceiptShell registers here so print can mount payload before window.print(). */
export function registerReceiptHost(setter: ReceiptHostSetter): () => void {
  receiptHostSetter = setter
  return () => {
    if (receiptHostSetter === setter) receiptHostSetter = null
  }
}

const STATUS_AR: Record<OrderStatus, string> = {
  pending_review: 'قيد المراجعة',
  preparing: 'قيد التجهيز',
  out_for_delivery: 'قيد التوصيل',
  delivered: 'تم التوصيل',
}

function formatDateParts(iso: string): { date_label: string; time_label: string } {
  if (!iso) return { date_label: '—', time_label: '—' }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date_label: '—', time_label: '—' }
  return {
    date_label: d.toLocaleDateString('ar-LY', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    time_label: d.toLocaleTimeString('ar-LY', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  }
}

export function orderStatusLabelAr(status: OrderStatus): string {
  return STATUS_AR[status] || status
}

export function buildReceiptPayload(
  order: Order,
  printer: PrinterSettings,
  site?: Pick<SiteSettings, 'site_name_ar' | 'brand_name_ar'> | null,
): ReceiptPayload {
  const { date_label, time_label } = formatDateParts(order.created_at)
  return {
    store_name:
      site?.site_name_ar?.trim() ||
      site?.brand_name_ar?.trim() ||
      'الرَّمَق',
    header_note: printer.header_note_ar || '',
    footer_note: printer.footer_note_ar || '',
    paper_width: printer.paper_width,
    order_code: order.order_code,
    created_at: order.created_at,
    date_label,
    time_label,
    status: order.status,
    status_label: orderStatusLabelAr(order.status),
    customer_name: order.customer_name,
    customer_phone: normalizePhone(order.customer_phone) || order.customer_phone,
    city: order.city_ar || order.city_en || '',
    address: order.customer_address || '',
    delivery_fee: order.delivery_fee,
    items: order.items.map((item) => ({
      name: item.name_ar || item.name_en || '—',
      qty: item.qty,
      price: item.price,
      line_total: Number((item.qty * item.price).toFixed(2)),
    })),
    subtotal: order.subtotal,
    discount_amount: order.discount_amount,
    total_amount: order.total_amount,
    points_earned: order.points_earned,
    points_redeemed: order.points_redeemed,
    applied_code: order.applied_code,
    notes: order.notes,
  }
}

async function postToPrintServer(
  url: string,
  payload: ReceiptPayload,
): Promise<boolean> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    return res.ok
  } finally {
    window.clearTimeout(timer)
  }
}

function waitFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) {
        resolve()
        return
      }
      window.requestAnimationFrame(() => step(left - 1))
    }
    step(count)
  })
}

/**
 * Print a receipt: optional POST to print_server_url, then browser print fallback.
 */
export async function printOrderReceipt(
  order: Order,
  printer: PrinterSettings,
  site?: Pick<SiteSettings, 'site_name_ar' | 'brand_name_ar'> | null,
): Promise<PrintReceiptResult> {
  if (!printer.enabled) {
    return {
      mode: 'browser',
      ok: false,
      message: 'الطابعة غير مفعّلة في الإعدادات',
    }
  }

  const payload = buildReceiptPayload(order, printer, site)

  const serverUrl = printer.print_server_url.trim()
  if (serverUrl) {
    try {
      const ok = await postToPrintServer(serverUrl, payload)
      if (ok) {
        return {
          mode: 'server',
          ok: true,
          message: 'تم إرسال الواصلة إلى خادم الطباعة',
        }
      }
    } catch {
      // fall through to browser print
    }
  }

  if (!receiptHostSetter) {
    return {
      mode: 'browser',
      ok: false,
      message: 'تعذر تجهيز الواصلة للطباعة',
    }
  }

  try {
    receiptHostSetter(payload)
    await waitFrames(3)
    document.body.classList.add('ramaq-printing-receipt')
    window.print()
    return {
      mode: 'browser',
      ok: true,
      message: serverUrl
        ? 'تعذر الوصول لخادم الطباعة — فُتحت طباعة المتصفح'
        : 'تم فتح نافذة طباعة الواصلة',
    }
  } catch {
    return {
      mode: 'browser',
      ok: false,
      message: 'تعذر فتح طباعة المتصفح',
    }
  } finally {
    window.setTimeout(() => {
      document.body.classList.remove('ramaq-printing-receipt')
    }, 600)
  }
}
