type PostgrestLikeError = {
  message?: string
  code?: string
  details?: string
  hint?: string
} | null

const FRIENDLY_BY_CODE: Record<string, string> = {
  '23505': 'هذا السجل موجود مسبقاً',
  '23502': 'حقل مطلوب ناقص — راجع البيانات المدخلة',
  '23503': 'مرجع غير صالح — السجل المرتبط غير موجود',
  '23514': 'قيمة غير مسموحة حسب قواعد البيانات',
  '42501': 'لا توجد صلاحية لتنفيذ هذه العملية',
  PGRST116: 'لم يتم العثور على السجل',
  '22P02': 'صيغة قيمة غير صحيحة',
}

function friendlyFromRaw(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('jwt') || lower.includes('api key')) {
    return 'تعذر الاتصال بقاعدة البيانات — تحقق من المفتاح'
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'تعذر الاتصال بالشبكة — حاول مرة أخرى'
  }
  if (lower.includes('duplicate') || lower.includes('unique')) {
    return 'هذا السجل موجود مسبقاً'
  }
  if (lower.includes('permission') || lower.includes('rls') || lower.includes('policy')) {
    return 'لا توجد صلاحية لتنفيذ هذه العملية'
  }
  if (lower.includes('violates') && lower.includes('not-null')) {
    return 'حقل مطلوب ناقص — راجع البيانات المدخلة'
  }
  return message
}

/**
 * Throw a user-facing Error when a PostgREST/Supabase error is present.
 * Prefers short Arabic messages over raw backend jargon when possible.
 */
export function throwIfError(
  error: PostgrestLikeError,
  fallback: string,
): void {
  if (!error) return

  const code = String(error.code || '').trim()
  if (code && FRIENDLY_BY_CODE[code]) {
    throw new Error(FRIENDLY_BY_CODE[code])
  }

  const raw = [error.message, error.details, error.hint]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(' — ')

  if (!raw) throw new Error(fallback)

  const friendly = friendlyFromRaw(raw)
  // Prefer fallback when the raw text is heavy PostgREST jargon.
  if (
    friendly.includes('JSON') ||
    friendly.includes('PGRST') ||
    friendly.includes('postgrest') ||
    friendly.includes('Could not find')
  ) {
    throw new Error(fallback)
  }

  throw new Error(friendly || fallback)
}
