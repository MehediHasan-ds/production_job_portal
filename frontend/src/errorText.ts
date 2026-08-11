export function errorText(err: unknown): string {
  const message = err instanceof Error ? err.message : 'request failed'
  const retry = (err as { retryAfter?: number })?.retryAfter
  return retry ? `${message} (retry after ${retry}s)` : message
}
