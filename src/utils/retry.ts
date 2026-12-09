export async function withRetry<T>(
  fn: () => Promise<T>,
  attempts = 2,
): Promise<T> {
  let lastError: unknown
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 200 * (i + 1)))
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('فشلت العملية بعد عدة محاولات')
}
