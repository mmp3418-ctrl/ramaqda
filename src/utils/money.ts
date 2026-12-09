/** Round to 2 decimal places using integer cents (exact money math). */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/** Parse LYD major units (allows decimals). */
export function parseLydInput(raw: string | number): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null
    return roundMoney(raw)
  }
  const cleaned = raw.replace(',', '.').replace(/[^\d.]/g, '').trim()
  if (!cleaned) return null
  const value = Number.parseFloat(cleaned)
  if (!Number.isFinite(value) || value < 0) return null
  return roundMoney(value)
}

export function parseIntInput(raw: string | number): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null
    return Math.round(raw)
  }
  const cleaned = raw.replace(/[^\d]/g, '').trim()
  if (!cleaned) return null
  const value = Number.parseInt(cleaned, 10)
  if (!Number.isFinite(value) || value < 0) return null
  return value
}

export function formatLyd(amount: number, locale: 'ar' | 'en' = 'ar'): string {
  const safe = roundMoney(Number.isFinite(amount) ? amount : 0)
  const formatted = new Intl.NumberFormat(locale === 'ar' ? 'ar-LY' : 'en-LY', {
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe)
  return locale === 'ar' ? `${formatted} د.ل` : `LYD ${formatted}`
}
