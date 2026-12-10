import type { Order, OrderItem, OrderStatus } from '@/types/database'
import { ORDER_STATUSES } from '@/types/database'
import { roundMoney } from '@/utils/money'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'
import { supabase } from '@/lib/supabase'

function normalizeItem(raw: unknown): OrderItem {
  if (!raw || typeof raw !== 'object') {
    return { name_ar: '', name_en: '', qty: 0, price: 0, product_id: null }
  }
  const row = raw as Record<string, unknown>
  return {
    product_id:
      row.product_id == null || row.product_id === ''
        ? null
        : String(row.product_id),
    name_ar: String(row.name_ar ?? row.name ?? ''),
    name_en: String(row.name_en ?? row.name ?? ''),
    qty: Math.max(0, Math.round(Number(row.qty ?? row.quantity) || 0)),
    price: roundMoney(Number(row.price ?? row.unit_price) || 0),
  }
}

function normalizeStatus(value: unknown): OrderStatus {
  const raw = String(value ?? '')
  if ((ORDER_STATUSES as string[]).includes(raw)) {
    return raw as OrderStatus
  }
  return 'pending_review'
}

function normalizeOrder(row: Record<string, unknown>): Order {
  const itemsRaw = Array.isArray(row.items) ? row.items : []
  return {
    id: String(row.id ?? ''),
    order_code: String(row.order_code ?? ''),
    customer_name: String(row.customer_name ?? ''),
    customer_phone: String(row.customer_phone ?? ''),
    customer_address: String(row.customer_address ?? ''),
    notes: String(row.notes ?? ''),
    items: itemsRaw.map(normalizeItem),
    subtotal: roundMoney(Number(row.subtotal) || 0),
    discount_amount: roundMoney(Number(row.discount_amount) || 0),
    total_amount: roundMoney(Number(row.total_amount) || 0),
    applied_code: String(row.applied_code ?? ''),
    points_earned: Math.max(0, Math.round(Number(row.points_earned) || 0)),
    points_redeemed: Math.max(0, Math.round(Number(row.points_redeemed) || 0)),
    status: normalizeStatus(row.status),
    delivery_company: String(row.delivery_company ?? ''),
    tracking_note: String(row.tracking_note ?? ''),
    city_ar: String(row.city_ar ?? ''),
    city_en: String(row.city_en ?? ''),
    delivery_fee: roundMoney(Number(row.delivery_fee) || 0),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export async function listOrders(): Promise<Order[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
    throwIfError(error, 'تعذر تحميل الطلبات')
    return (data ?? []).map((row) =>
      normalizeOrder(row as Record<string, unknown>),
    )
  })
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<Order> {
  return withRetry(async () => {
    if (!(ORDER_STATUSES as string[]).includes(status)) {
      throw new Error('حالة الطلب غير صالحة')
    }

    const { data, error } = await supabase
      .from('orders')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single()

    throwIfError(error, 'تعذر تحديث حالة الطلب')
    if (!data) throw new Error('تعذر تحديث حالة الطلب — لم يُرجع الصف')
    return normalizeOrder(data as Record<string, unknown>)
  })
}

export async function countOrdersByStatus(): Promise<
  Record<OrderStatus | 'all', number>
> {
  const orders = await listOrders()
  const counts: Record<OrderStatus | 'all', number> = {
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
}
