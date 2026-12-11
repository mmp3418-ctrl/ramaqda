/**
 * Normalize phone numbers for reliable matching across balances, ledger, and orders.
 * Strips spaces/dashes/parentheses/symbols; normalizes `+` / `00` country prefixes.
 * Libya local mobiles (`09…`) stay as `09…`; international `+218` / `00218` / `218` → `09…` when possible.
 */
export function normalizePhone(raw: string): string {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return ''

  let digits = trimmed.replace(/[^\d+]/g, '')

  if (digits.startsWith('+')) {
    digits = digits.slice(1)
  }
  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  }

  digits = digits.replace(/\D/g, '')
  if (!digits) return ''

  // +218 9X… / 218 9X… → 09X…
  if (digits.startsWith('218') && digits.length >= 12) {
    const national = digits.slice(3)
    if (national.startsWith('9')) return `0${national}`
    if (national.startsWith('0')) return national
    return national
  }

  // Bare 9XXXXXXXX (9 digits) → 09XXXXXXXX
  if (digits.length === 9 && digits.startsWith('9')) {
    return `0${digits}`
  }

  return digits
}

/** Digits-only match key (last 9 national digits when possible). */
export function phoneMatchKey(raw: string): string {
  const normalized = normalizePhone(raw)
  if (!normalized) return ''
  const digits = normalized.replace(/\D/g, '')
  if (digits.length >= 9) return digits.slice(-9)
  return digits
}

export function phonesMatch(a: string, b: string): boolean {
  const ka = phoneMatchKey(a)
  const kb = phoneMatchKey(b)
  if (!ka || !kb) return false
  return ka === kb || a.includes(kb) || b.includes(ka)
}
