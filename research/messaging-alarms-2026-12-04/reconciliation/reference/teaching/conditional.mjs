import { classifyProvider, pushIntent } from '../notification-policy.mjs'

// Pure lesson model. A database must perform the equivalent claim atomically.
export function claimLease(job, { now, leaseMs }) {
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(leaseMs) || leaseMs <= 0) return null
  if (now < job.runAt || now >= job.expiresAt) return null
  if (job.state !== 'pending' && !(job.state === 'leased' && now >= job.leaseUntil)) return null
  return {
    ...job,
    state: 'leased',
    leaseUntil: Math.min(now + leaseMs, job.expiresAt),
    fence: job.fence + 1,
  }
}

export function settleLease(job, { now, fence, state }) {
  if (!Number.isSafeInteger(now) || !['completed', 'suppressed'].includes(state) ||
      job.state !== 'leased' || job.fence !== fence || now >= job.leaseUntil) return null
  return { ...job, state, leaseUntil: null }
}

// Exercise only. The injected loader owns identity and current authorisation;
// transport receives an opaque verified device reference, never a URL from the client.
export async function dispatchNudge(job, { now, loadAuthorisedTarget, send }) {
  const current = await loadAuthorisedTarget(job)
  if (!current || current.audienceGeneration !== job.audienceGeneration ||
      current.scheduleRevision !== job.scheduleRevision) return 'suppressed'
  const intent = pushIntent({
    now: now(),
    expires: Math.min(job.expiresAt, current.expiresAt),
    current: current.active === true,
    optedIn: current.optedIn === true,
  })
  if (!intent) return 'suppressed'
  try {
    const status = await send(current.deviceRef, intent)
    return classifyProvider({ status })
  } catch {
    return 'unknown_acceptance'
  }
}

// Accept a one-shot sample only when explicitly chosen and still fresh.
// This constructs a preview; nothing here calls geolocation or a service.
export function locationPreview(sample, { selected, now, maxAgeMs }) {
  if (!selected || !sample || !Number.isSafeInteger(now) ||
      !Number.isSafeInteger(maxAgeMs) || maxAgeMs <= 0) return null
  const { latitude, longitude, accuracy, timestamp } = sample
  if (![latitude, longitude, accuracy, timestamp].every(Number.isFinite) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180 ||
      Math.abs(timestamp) > 8.64e15 || accuracy < 0 ||
      timestamp > now || now - timestamp > maxAgeMs) return null
  return {
    lat: latitude,
    lon: longitude,
    accuracyMetres: Math.ceil(accuracy),
    capturedAt: new Date(timestamp).toISOString(),
  }
}
