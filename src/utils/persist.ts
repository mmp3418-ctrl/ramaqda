import { throwIfError } from '@/utils/supabaseError'

/** ISO timestamp for updated_at columns. */
export function nowIso(): string {
  return new Date().toISOString()
}

/** Remove keys whose value is `undefined` (never send them to PostgREST). */
export function stripUndefined<T extends Record<string, unknown>>(
  input: T,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) out[key] = value
  }
  return out
}

type PostgrestLikeError = {
  message?: string
  code?: string
  details?: string
  hint?: string
} | null

/**
 * Assert a write returned a row. Throws a clear Arabic message on failure.
 * Never treats a silent empty response as success.
 */
export function assertWrittenRow<T>(
  data: T | null | undefined,
  error: PostgrestLikeError,
  fallback: string,
): T {
  throwIfError(error, fallback)
  if (data == null) {
    throw new Error(`${fallback} — لم يُرجع الصف من قاعدة البيانات`)
  }
  return data
}

/**
 * Assert a delete/update affected at least one row when using `.select()`.
 */
export function assertAffectedRows(
  data: unknown[] | null | undefined,
  error: PostgrestLikeError,
  fallback: string,
): void {
  throwIfError(error, fallback)
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`${fallback} — لم يتأثر أي صف`)
  }
}

export function asBool(value: unknown, fallback = false): boolean {
  if (value === undefined || value === null) return fallback
  return Boolean(value)
}

export function asNonNegNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 0) return fallback
  return n
}

export function asNonNegInt(value: unknown, fallback = 0): number {
  return Math.max(0, Math.round(asNonNegNumber(value, fallback)))
}

export function asTrimmedString(value: unknown, fallback = ''): string {
  if (value == null) return fallback
  return String(value).trim()
}
