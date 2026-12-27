const WINDOW_MS = 60_000
const MAX_ENTRIES = 5_000
const buckets = new Map()
let lastCleanup = Date.now()

function limitPerMinute() {
  const value = Number(process.env.RATE_LIMIT_PER_MIN)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 10
}

function cleanup(now) {
  if (now - lastCleanup < WINDOW_MS) return
  for (const [key, entry] of buckets) {
    if (now - entry.start >= WINDOW_MS) buckets.delete(key)
  }
  if (buckets.size > MAX_ENTRIES) {
    buckets.clear()
  }
  lastCleanup = now
}

/**
 * Best-effort rate limit. In serverless environments the memory is per
 * instance, so this is a first barrier, not a global guarantee.
 */
export function checkRateLimit(ip) {
  const now = Date.now()
  cleanup(now)

  const key = ip || 'unknown'
  const limit = limitPerMinute()
  const entry = buckets.get(key)

  if (!entry || now - entry.start >= WINDOW_MS) {
    buckets.set(key, { start: now, count: 1 })
    return { allowed: true, remaining: limit - 1 }
  }

  entry.count += 1

  if (entry.count > limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((entry.start + WINDOW_MS - now) / 1000)),
    }
  }

  return { allowed: true, remaining: limit - entry.count }
}
