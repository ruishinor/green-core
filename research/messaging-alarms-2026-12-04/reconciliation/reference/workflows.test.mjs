import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { setTimeout as pause } from 'node:timers/promises'
import { Store } from './store.mjs'
import { localAt, scheduleInstant } from './time.mjs'
import { pendingQueue } from './pending.mjs'
import { lab } from './server.mjs'
import { classifyProvider, pushIntent } from './notification-policy.mjs'

const T = Date.parse('2026-12-04T18:00:00+01:00')
const MIN = 60_000
const ws = 'tur'
const timing = offset => ({ at: localAt(T + offset * MIN, 'Europe/Oslo'), zone: 'Europe/Oslo', graceMinutes: 10 })
function fixtures(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gc-comms-v2-'))
  const file = join(dir, 'test.sqlite')
  const stores = []
  const open = () => { const db = new Store(file); stores.push(db); return db }
  const s = open()
  for (const actor of ['ada', 'bo', 'liv', 'kim']) s.member(ws, actor, true)
  s.member('other', 'eli', true)
  t.after(() => {
    for (const db of stores) if (db.db.isOpen) db.close()
    rmSync(dir, { force: true, recursive: true })
  })
  return { s, open }
}
const create = (kind, more = {}) => ({
  op: 'make-' + kind, workspace: ws, record: kind + '-1', action: 'create', kind,
  to: ['bo', 'liv'], validUntil: T + MIN, ...more,
})
const plan = (more = {}) => create('plan', { to: [], subject: 'bo', contact: 'liv', timing: timing(20), ...more })
const action = (record, action, other = {}) => ({ op: record + '-' + action.replaceAll('_', '-'), workspace: ws, record, action, ...other })
const accepted = result => assert.equal(result.code, 'accepted')

test('selected message and important attention reach only matching current audiences', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', create('message', { text: 'Meet at the gate', attention: true }), T))
  assert.equal(s.read(ws, 'bo', 'message-1', T).text, 'Meet at the gate')
  assert.equal(s.read(ws, 'liv', 'message-1', T).urgent, true)
  assert.equal(s.read(ws, 'kim', 'message-1', T), null)
  assert.equal(s.read('other', 'eli', 'message-1', T), null)
  assert.deepEqual(s.notices(ws, 'kim', T), [])
  assert.equal(s.notices(ws, 'liv', T).length, 1)
  s.member(ws, 'bo', false)
  s.member(ws, 'bo', true)
  assert.equal(s.read(ws, 'bo', 'message-1', T), null)
  assert.deepEqual(s.notices(ws, 'bo', T), [])
  assert.deepEqual(s.read(ws, 'ada', 'message-1', T).audience, ['liv'])
})

test('immediate check keeps responses sender and respondent scoped', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', create('check', { prompt: 'ok' }), T))
  accepted(s.apply('bo', action('check-1', 'answer', { answer: 'need_help' }), T + 1))
  assert.equal(s.read(ws, 'bo', 'check-1', T + 2).response, 'need_help')
  assert.equal(s.read(ws, 'liv', 'check-1', T + 2).response, null)
  assert.deepEqual(s.read(ws, 'liv', 'check-1', T + 2).responses, [])
  assert.equal(s.read(ws, 'ada', 'check-1', T + 2).responses[0].value, 'need_help')
  assert.equal(s.list(ws, 'ada', T + 2).some(x => x.kind === 'help'), false)
})

test('assistance acknowledges, offers, confirms, withdraws and resolves explicitly', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', create('help'), T))
  accepted(s.apply('bo', action('help-1', 'ack'), T))
  assert.equal(s.apply('ada', action('help-1', 'confirm', { helper: 'bo' }), T).code, 'offer_required')
  accepted(s.apply('bo', action('help-1', 'offer'), T))
  accepted(s.apply('ada', action('help-1', 'confirm', { helper: 'bo' }), T))
  assert.equal(s.read(ws, 'liv', 'help-1', T).helper, null)
  assert.equal(s.read(ws, 'bo', 'help-1', T).helper, 'bo')
  accepted(s.apply('bo', action('help-1', 'withdraw_offer'), T))
  assert.equal(s.read(ws, 'ada', 'help-1', T).helper, null)
  accepted(s.apply('ada', action('help-1', 'resolve'), T))
  assert.equal(s.apply('liv', action('help-1', 'offer'), T + 1).code, 'closed')
  assert.deepEqual(s.notices(ws, 'liv', T + 1), [])
})

test('block and rate limits restrict new attempts without revealing audiences', t => {
  const { s } = fixtures(t)
  accepted(s.block(ws, 'bo', 'ada'))
  assert.equal(s.apply('ada', create('check', { prompt: 'ok' }), T).code, 'choose_other_recipients')
  for (let i = 0; i < 8; i++) accepted(s.apply('ada', create('message', { to: ['liv'], text: 'Test', op: 'm-' + i, record: 'm-' + i }), T))
  assert.equal(s.apply('ada', create('message', { to: ['liv'], text: 'Later' }), T).code, 'slow_down')
})

test('proposed schedule emits nothing before subject consent or for an unaccepted contact', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', plan({ followUp: true, activityLabel: 'Synthetic route' }), T))
  assert.equal(s.read(ws, 'liv', 'plan-1', T), null)
  assert.equal(s.tick(T + MIN), 0)
  accepted(s.apply('bo', action('plan-1', 'agree'), T + MIN))
  const view = s.read(ws, 'liv', 'plan-1', T + MIN)
  assert.equal(view.status, 'invited')
  assert.equal(view.activityLabel, null)
  assert.equal(s.tick(T + 20 * MIN), 1)
  assert.equal(s.notices(ws, 'bo', T + 20 * MIN)[0].purpose, 'due')
  assert.equal(s.tick(T + 30 * MIN), 0)
  assert.deepEqual(s.notices(ws, 'liv', T + 30 * MIN), [])
  assert.equal(s.read(ws, 'ada', 'plan-1', T + 30 * MIN).status, 'overdue')
  const again = T + 40 * MIN
  accepted(s.apply('ada', plan({ record: 'plan-2', op: 'plan-2', timing: timing(60), validUntil: again + MIN }), again))
  accepted(s.apply('bo', action('plan-2', 'agree'), again))
  accepted(s.apply('bo', action('plan-2', 'answer', { answer: 'ok' }), again + MIN))
  assert.equal(s.read(ws, 'liv', 'plan-2', again + MIN).response, null)
  assert.equal(s.apply('liv', action('plan-2', 'agree'), again + MIN).code, 'closed')
})

test('restart catches up once, with optional overdue attention only for an agreed contact', t => {
  const { s, open } = fixtures(t)
  accepted(s.apply('ada', plan({ followUp: true }), T))
  accepted(s.apply('bo', action('plan-1', 'agree'), T))
  accepted(s.apply('liv', action('plan-1', 'agree'), T))
  s.close()
  const reopened = open()
  const later = T + 35 * MIN
  assert.equal(reopened.tick(later), 1)
  assert.equal(reopened.tick(later), 0)
  assert.deepEqual(reopened.notices(ws, 'bo', later), [])
  assert.equal(reopened.notices(ws, 'liv', later)[0].purpose, 'missing')
  accepted(reopened.apply('bo', action('plan-1', 'answer', { answer: 'ok' }), later))
  assert.equal(reopened.read(ws, 'liv', 'plan-1', later).status, 'responded')
  assert.deepEqual(reopened.notices(ws, 'liv', later), [])
})

test('extension invalidates old job generation; withdrawal suppresses notices', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', plan({ followUp: true }), T))
  accepted(s.apply('bo', action('plan-1', 'agree'), T))
  accepted(s.apply('liv', action('plan-1', 'agree'), T))
  assert.equal(s.apply('bo', action('plan-1', 'extend', { timing: timing(40), revision: 1 }), T).code, 'refresh_first')
  accepted(s.apply('bo', action('plan-1', 'extend', { timing: timing(40), revision: 3 }), T))
  assert.equal(s.tick(T + 30 * MIN), 0)
  accepted(s.apply('liv', action('plan-1', 'leave'), T + 35 * MIN))
  assert.equal(s.read(ws, 'liv', 'plan-1', T + 35 * MIN), null)
  assert.equal(s.tick(T + 40 * MIN), 1)
  accepted(s.apply('bo', action('plan-1', 'leave'), T + 41 * MIN))
  assert.equal(s.tick(T + 50 * MIN), 0)
  assert.deepEqual(s.notices(ws, 'bo', T + 50 * MIN), [])
})

test('no answer becomes overdue, then expires; responder before grace wins over worker', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', plan({ followUp: true }), T))
  accepted(s.apply('bo', action('plan-1', 'agree'), T))
  accepted(s.apply('liv', action('plan-1', 'agree'), T))
  accepted(s.apply('bo', action('plan-1', 'answer', { answer: 'ok' }), T + 30 * MIN))
  assert.equal(s.tick(T + 31 * MIN), 0)
  const late = T + 151 * MIN
  accepted(s.apply('bo', plan({ subject: 'bo', contact: null, record: 'plan-2', op: 'plan-2' }), T))
  assert.equal(s.read(ws, 'bo', 'plan-2', late).status, 'expired')
  assert.equal(s.apply('bo', action('plan-2', 'answer', { answer: 'ok' }), late).code, 'closed')
})

test('snapshot and queued attention both respect removal of subject or watching contact', t => {
  const { s } = fixtures(t)
  accepted(s.apply('ada', plan({ followUp: true }), T))
  accepted(s.apply('bo', action('plan-1', 'agree'), T))
  accepted(s.apply('liv', action('plan-1', 'agree'), T))
  s.member(ws, 'bo', false)
  assert.equal(s.tick(T + 35 * MIN), 0)
  assert.equal(s.read(ws, 'liv', 'plan-1', T + 35 * MIN), null)
  assert.deepEqual(s.notices(ws, 'liv', T + 35 * MIN), [])
})

test('schedule parser exposes a DST gap and both autumn offsets', () => {
  assert.throws(() => scheduleInstant('2026-03-29T02:30+01:00', 'Europe/Oslo'))
  assert.throws(() => scheduleInstant('2026-02-31T11:00+01:00', 'Europe/Oslo'))
  const first = scheduleInstant('2026-10-25T02:30+02:00', 'Europe/Oslo')
  const second = scheduleInstant('2026-10-25T02:30+01:00', 'Europe/Oslo')
  assert.equal(second - first, 60 * MIN)
  assert.equal(localAt(second, 'Europe/Oslo'), '2026-10-25T02:30+01:00')
})

test('generic push expires with the record, and provider status asserts no presentation', () => {
  const options = { now: T, expires: T + 20_001, current: true, optedIn: true }
  assert.deepEqual(pushIntent(options), {
    payload: '{"v":1,"signal":"refresh"}',
    options: { TTL: 20, urgency: 'normal' },
  })
  assert.equal(pushIntent({ ...options, current: false }), null)
  assert.equal(pushIntent({ ...options, optedIn: false }), null)
  assert.equal(pushIntent({ ...options, expires: T + 999 }), null)
  assert.equal(classifyProvider({ status: 201 }), 'provider_accepted')
  assert.equal(classifyProvider({ status: 410 }), 'remove_subscription')
  assert.equal(classifyProvider({ status: 429 }), 'retry_if_current')
  assert.equal(classifyProvider({ networkError: true }), 'unknown_acceptance')
})

test('background lab tick produces a due cue without an inbox request', async t => {
  let clock = T
  const app = lab({ now: () => clock, interval: 5 })
  t.after(() => app.close())
  accepted(app.store.apply('bo', plan({ subject: 'bo', contact: null }), clock))
  clock = T + 20 * MIN
  const stop = Date.now() + 1000
  while (!app.store.notices(ws, 'bo', clock).length && Date.now() < stop) await pause(10)
  assert.equal(app.store.notices(ws, 'bo', clock).length, 1)
  assert.equal(app.store.notices(ws, 'bo', clock)[0].purpose, 'due')
})

test('same operation replays after response loss; expired unknown performs receipt lookup only', async t => {
  const { s } = fixtures(t)
  const state = new Map()
  const storage = { getItem: k => state.get(k), setItem: (k, v) => state.set(k, v), removeItem: k => state.delete(k) }
  const scope = { actor: 'ada', workspace: ws }
  pendingQueue(storage, scope).save({ ...scope, ...create('help') }, T + MIN)
  const lost = await pendingQueue(storage, scope).retry({
    now: T, send: command => { accepted(s.apply('ada', command, T)); throw Error('synthetic loss') },
  })
  assert.equal(lost.code, 'unknown')
  const after = pendingQueue(storage, scope)
  assert.equal(pendingQueue(storage, { ...scope, actor: 'bo' }).get(), null)
  assert.equal((await after.retry({
    now: T + 2 * MIN, send: () => assert.fail('expired publish'),
    lookup: op => s.receipt(ws, 'ada', op, T + 2 * MIN),
  })).code, 'accepted')
  assert.equal(after.get(), null)
  const duplicate = s.apply('ada', create('help'), T + 1)
  assert.equal(duplicate.replay, true)
  assert.equal(s.apply('ada', create('help', { text: 'Changed' }), T).code, 'operation_changed')
  assert.equal(s.notices(ws, 'bo', T).length, 1)
})

test('HTTP handler profiles enforce selected access and request/response contracts', async t => {
  const app = lab({ now: () => T, interval: 0 })
  t.after(() => app.close())
  const socket = process.env.GC_REAL_HTTP === '1'
  const url = socket ? await app.listen() : 'http://127.0.0.1:4176'
  async function request(path, { headers, method = 'GET', body }) {
    if (socket) return fetch(url + path, { headers, method, body })
    const req = Readable.from(body ? [Buffer.from(body)] : [])
    req.method = method
    req.url = path
    req.headers = Object.fromEntries(new Headers(headers))
    req.headers.host = new URL(url).host
    const outgoing = new Headers()
    let status, content
    await app.dispatch(req, {
      setHeader: (key, value) => outgoing.set(key, value),
      writeHead: (code, header) => {
        status = code
        for (const [name, value] of Object.entries(header)) outgoing.set(name, value)
      },
      end: data => { content = data },
    }, url)
    return { status, headers: outgoing, json: async () => JSON.parse(content) }
  }
  async function login(actor) {
    const start = await request('/session', {
      method: 'POST', headers: { Origin: url, 'Content-Type': 'application/json' }, body: JSON.stringify({ actor }),
    })
    assert.equal(start.status, 200)
    const cookie = start.headers.get('set-cookie').split(';')[0]
    return (path, data) => request(path, {
      headers: { Cookie: cookie, Origin: url, ...(data ? { 'Content-Type': 'application/json' } : {}) },
      ...(data ? { method: 'POST', body: JSON.stringify(data) } : {}),
    })
  }
  const a = await login('ada'), b = await login('bo'), c = await login('kim')
  const sent = await a('/actions', { ...create('check', { prompt: 'ok' }), actor: 'ada' })
  assert.equal(sent.status, 200)
  assert.equal(sent.headers.get('cache-control'), 'no-store')
  const inbox = await (await b('/inbox')).json()
  assert.equal(inbox.records[0].id, 'check-1')
  const missing = await c('/record?id=check-1')
  const unknown = await c('/record?id=unknown')
  assert.deepEqual([missing.status, await missing.json()], [unknown.status, await unknown.json()])
  assert.equal((await b('/actions', { ...action('check-1', 'answer', { answer: 'ok' }), actor: 'bo' })).status, 200)
  assert.equal((await (await a('/record?id=check-1')).json()).responses[0].value, 'ok')
})
