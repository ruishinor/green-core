// Request-only seam for the hardware experiment. No URL or credential is
// accepted here. A real adapter must bind a vetted subscription to its account.
export function pushIntent({ now, expires, current, optedIn }) {
  if (!current || !optedIn || !Number.isSafeInteger(now) || !Number.isSafeInteger(expires)) return null
  const ttl = Math.min(120, Math.floor((expires - now) / 1000))
  if (ttl <= 0) return null
  return { payload: JSON.stringify({ v: 1, signal: 'refresh' }), options: { TTL: ttl, urgency: 'normal' } }
}

export function classifyProvider({ status, networkError = false }) {
  if (networkError) return 'unknown_acceptance'
  if (status >= 200 && status < 300) return 'provider_accepted'
  if (status === 404 || status === 410) return 'remove_subscription'
  if (status === 429 || status >= 500) return 'retry_if_current'
  return 'configuration_or_request_error'
}
