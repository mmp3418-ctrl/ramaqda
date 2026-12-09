export function createLocalId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

/** Digits only for wa.me links (Libya default country code 218). */
export function normalizeWaLinkNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('218')) return digits
  if (digits.startsWith('0')) return `218${digits.slice(1)}`
  return digits
}
