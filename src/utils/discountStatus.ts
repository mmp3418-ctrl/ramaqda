import type { DiscountBadgeState, DiscountCode } from '@/types/database'

export function isCodeExpired(code: DiscountCode, now = Date.now()): boolean {
  if (!code.expires_at) return false
  const ts = Date.parse(code.expires_at)
  if (!Number.isFinite(ts)) return false
  return ts < now
}

export function getDiscountBadgeState(
  code: DiscountCode,
  now = Date.now(),
): DiscountBadgeState {
  if (code.is_used || isCodeExpired(code, now)) return 'used_or_expired'
  if (!code.is_published || !code.is_active) return 'unpublished'
  return 'available'
}
