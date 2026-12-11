import type { Order, OrderItem, OrderStatus } from '@/types/database'
import { ORDER_STATUSES } from '@/types/database'
import { roundMoney } from '@/utils/money'
import {
  asNonNegInt,
  asTrimmedString,
  assertAffectedRows,
  assertWrittenRow,
  nowIso,
} from '@/utils/persist'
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
    name_ar: asTrimmedString(row.name_ar ?? row.name),
    name_en: asTrimmedString(row.name_en ?? row.name),
    qty: asNonNegInt(row.qty ?? row.quantity),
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
    id: asTrimmedString(row.id),
    order_code: asTrimmedString(row.order_code),
    customer_name: asTrimmedString(row.customer_name),
    customer_phone: asTrimmedString(row.customer_phone),
    customer_address: asTrimmedString(row.customer_address),
    notes: asTrimmedString(row.notes),
    items: itemsRaw.map(normalizeItem),
    subtotal: roundMoney(Number(row.subtotal) || 0),
    discount_amount: roundMoney(Number(row.discount_amount) || 0),
    total_amount: roundMoney(Number(row.total_amount) || 0),
    applied_code: asTrimmedString(row.applied_code),
    points_earned: asNonNegInt(row.points_earned),
    points_redeemed: asNonNegInt(row.points_redeemed),
    status: normalizeStatus(row.status),
    delivery_company: asTrimmedString(row.delivery_company),
    tracking_note: asTrimmedString(row.tracking_note),
    city_ar: asTrimmedString(row.city_ar),
    city_en: asTrimmedString(row.city_en),
    delivery_fee: roundMoney(Number(row.delivery_fee) || 0),
    created_at: asTrimmedString(row.created_at),
    updated_at: asTrimmedString(row.updated_at),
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
        updated_at: nowIso(),
      })
      .eq('id', id)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر تحديث حالة الطلب')

    const { data: confirmed, error: confirmError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single()

    const verified = assertWrittenRow(
      confirmed ?? row,
      confirmError,
      'تعذر التحقق من تحديث حالة الطلب',
    )
    return normalizeOrder(verified as Record<string, unknown>)
  })
}

export async function deleteOrder(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('orders')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف الطلبية')
  })
}
