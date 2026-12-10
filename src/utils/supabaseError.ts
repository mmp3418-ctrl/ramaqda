export function throwIfError(
  error: { message?: string; code?: string; details?: string; hint?: string } | null,
  fallback: string,
): void {
  if (!error) return
  const parts = [error.message, error.details, error.hint]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
  throw new Error(parts.join(' — ') || fallback)
}
