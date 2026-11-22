/**
 * Simple in-memory throttle for expensive side-effects on GET paths.
 * Survives within a warm serverless/Node instance; resets on cold start (safe).
 */

const lastRunByKey = new Map<string, number>()

export function shouldRunThrottled(key: string, intervalMs: number): boolean {
  const now = Date.now()
  const last = lastRunByKey.get(key) || 0
  if (now - last < intervalMs) {
    return false
  }
  lastRunByKey.set(key, now)
  return true
}
