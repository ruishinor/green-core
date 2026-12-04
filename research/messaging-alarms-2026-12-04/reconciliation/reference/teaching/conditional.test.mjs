import test from 'node:test'
import assert from 'node:assert/strict'
import { claimLease, settleLease, dispatchNudge, locationPreview } from './conditional.mjs'

const job = {
  state: 'pending', runAt: 1000, expiresAt: 12000, fence: 0,
  audienceGeneration: 4, scheduleRevision: 2,
}

test('an expired owner cannot complete the replacement worker lease', () => {
  assert.equal(claimLease(job, { now: 500, leaseMs: 1000 }), null)
  const first = claimLease(job, { now: 1000, leaseMs: 1000 })
  assert.equal(first.fence, 1)
  assert.equal(claimLease(first, { now: 1500, leaseMs: 1000 }), null)
  const second = claimLease(first, { now: 2000, leaseMs: 1000 })
  assert.equal(second.fence, 2)
  assert.equal(settleLease(second, { now: 2500, fence: first.fence, state: 'completed' }), null)
  assert.equal(settleLease(second, { now: 3000, fence: second.fence, state: 'completed' }), null)
  assert.equal(settleLease(second, { now: 2500, fence: second.fence, state: 'completed' }).state, 'completed')
})

test('a generic nudge is suppressed for revoked, superseded or expired work', async () => {
  const target = {
    audienceGeneration: 4, scheduleRevision: 2, expiresAt: 6000, active: true,
    optedIn: true, deviceRef: 'synthetic-device',
  }
  for (const change of [
    { audienceGeneration: 5 },
    { scheduleRevision: 3 },
    { active: false },
    { optedIn: false },
    { expiresAt: 1999 },
  ]) {
    const result = await dispatchNudge(job, {
      now: () => 2000,
      loadAuthorisedTarget: async () => ({ ...target, ...change }),
      send: async () => assert.fail('Suppressed work reached transport'),
    })
    assert.equal(result, 'suppressed')
  }
})

test('provider acceptance and ambiguity preserve their separate meanings', async () => {
  const deps = {
    now: () => 2000,
    loadAuthorisedTarget: async () => ({
      audienceGeneration: 4, scheduleRevision: 2, expiresAt: 6000, active: true,
      optedIn: true, deviceRef: 'synthetic-device',
    }),
  }
  const accepted = await dispatchNudge(job, {
    ...deps,
    send: async (deviceRef, intent) => {
      assert.equal(deviceRef, 'synthetic-device')
      assert.deepEqual(JSON.parse(intent.payload), { v: 1, signal: 'refresh' })
      assert.equal(intent.options.TTL, 4)
      return 201
    },
  })
  assert.equal(accepted, 'provider_accepted')
  assert.equal(await dispatchNudge(job, { ...deps, send: async () => 410 }), 'remove_subscription')
  assert.equal(await dispatchNudge(job, {
    ...deps, send: async () => { throw Error('response lost') },
  }), 'unknown_acceptance')
})

test('location preview is explicit, bounded and fresh', () => {
  const sample = { latitude: 60, longitude: 10, accuracy: 23.5, timestamp: 1000 }
  const options = { selected: true, now: 2000, maxAgeMs: 1500 }
  assert.equal(locationPreview(sample, { ...options, selected: false }), null)
  assert.equal(locationPreview(sample, { ...options, now: 3000 }), null)
  assert.equal(locationPreview({ ...sample, timestamp: 2001 }, options), null)
  assert.equal(locationPreview({ ...sample, longitude: 181 }, options), null)
  assert.deepEqual(locationPreview(sample, options), {
    lat: 60, lon: 10, accuracyMetres: 24, capturedAt: '1970-01-01T00:00:01.000Z',
  })
})
