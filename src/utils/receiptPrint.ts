import type { Order, PrinterSettings, SiteSettings } from '@/types/database'
import { formatLyd } from '@/utils/money'
import { normalizePhone } from '@/utils/phone'

export type ReceiptPayload = {
  store_name: string
  header_note: string
  footer_note: string
  paper_width: '80mm' | '58mm'
  order_code: string
  created_at: string
  customer_name: string
  customer_phone: string
  city: string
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

export function buildReceiptPayload(
  order: Order,
  printer: PrinterSettings,
  site?: Pick<SiteSettings, 'site_name_ar' | 'brand_name_ar'> | null,
): ReceiptPayload {
  return {
    store_name:
      site?.site_name_ar?.trim() ||
      site?.brand_name_ar?.trim() ||
      'الرمق',
    header_note: printer.header_note_ar || '',
    footer_note: printer.footer_note_ar || '',
    paper_width: printer.paper_width,
    order_code: order.order_code,
    created_at: order.created_at,
    customer_name: order.customer_name,
    customer_phone: normalizePhone(order.customer_phone) || order.customer_phone,
    city: order.city_ar || order.city_en || '',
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

export type PrintReceiptResult = {
  mode: 'server' | 'browser'
  ok: boolean
  message: string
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

function fillReceiptDom(
  root: HTMLElement,
  payload: ReceiptPayload,
): void {
  const set = (sel: string, text: string) => {
    const el = root.querySelector(sel)
    if (el) el.textContent = text
  }

  root.setAttribute('data-paper', payload.paper_width)
  set('[data-r="store"]', payload.store_name)
  set('[data-r="header"]', payload.header_note)
  set('[data-r="code"]', payload.order_code)
  set(
    '[data-r="date"]',
    payload.created_at
      ? new Date(payload.created_at).toLocaleString('ar-LY')
      : '',
  )
  set('[data-r="customer"]', payload.customer_name || '—')
  set('[data-r="phone"]', payload.customer_phone || '—')
  set('[data-r="city"]', payload.city || '—')
  set('[data-r="delivery"]', formatLyd(payload.delivery_fee, 'ar'))
  set('[data-r="subtotal"]', formatLyd(payload.subtotal, 'ar'))
  set('[data-r="discount"]', formatLyd(payload.discount_amount, 'ar'))
  set('[data-r="total"]', formatLyd(payload.total_amount, 'ar'))
  set(
    '[data-r="points"]',
    `+${payload.points_earned} / −${payload.points_redeemed}`,
  )
  set('[data-r="code-applied"]', payload.applied_code || '—')
  set('[data-r="notes"]', payload.notes || '')
  set('[data-r="footer"]', payload.footer_note)

  const itemsHost = root.querySelector('[data-r="items"]')
  if (itemsHost) {
    itemsHost.innerHTML = ''
    for (const item of payload.items) {
      const row = document.createElement('div')
      row.className = 'receipt-item'
      row.innerHTML = `<span class="receipt-item-name"></span><span class="receipt-item-meta"></span>`
      const nameEl = row.querySelector('.receipt-item-name')
      const metaEl = row.querySelector('.receipt-item-meta')
      if (nameEl) nameEl.textContent = item.name
      if (metaEl) {
        metaEl.textContent = `×${item.qty} · ${formatLyd(item.line_total, 'ar')}`
      }
      itemsHost.appendChild(row)
    }
  }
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
  const root = document.getElementById('ramaq-receipt-root')
  if (!root) {
    return {
      mode: 'browser',
      ok: false,
      message: 'تعذر تجهيز الواصلة للطباعة',
    }
  }

  fillReceiptDom(root, payload)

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

  try {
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
    }, 500)
  }
}
