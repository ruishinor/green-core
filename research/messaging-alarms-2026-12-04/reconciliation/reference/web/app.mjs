import { localAt, scheduleInstant } from '/time.mjs'
import { pendingQueue } from '/pending.mjs'

const $ = s => document.querySelector(s)
const names = { ada: 'Ada', bo: 'Bo', liv: 'Liv', kim: 'Kim', eli: 'Eli' }
const titles = { message: 'Ny melding', help: 'Be om hjelp', check: 'Be om innsjekk', plan: 'Avtal innsjekk' }
const prompts = { ok: 'Går det bra?', arrived: 'Har du kommet fram?', check_in: 'Kan du sjekke inn?', need_help: 'Trenger du hjelp?', expected_return: 'Tilbake innen' }
const replies = { ok: 'Det går bra', arrived: 'Jeg er framme', delayed: 'Jeg er forsinket', contact_me: 'Kontakt meg', need_help: 'Jeg trenger hjelp', ack: 'Sett', offer: 'Kan hjelpe' }
const statusText = { scheduled: 'Avtalt', proposed: 'Venter på svar', invited: 'Forespurt kontakt', due: 'Tid for innsjekk', overdue: 'Ikke svart ennå', responded: 'Svart', cancelled: 'Avlyst', resolved: 'Ferdig', withdrawn: 'Trukket', expired: 'Utløpt' }
const failures = { unknown: 'Fikk ikke svar. Prøv igjen.', unknown_expired: 'Kan ikke bekrefte tidligere forsøk.', expired_draft: 'Utløpt. Åpne en ny henvendelse.', choose_other_recipients: 'Velg mottakere på nytt.', invalid_plan: 'Sjekk deltakere og tidspunkt.', slow_down: 'Vent litt før du sender flere.', refresh_first: 'Avtalen er endret. Oppdater først.', closed: 'Henvendelsen er avsluttet.', unavailable: 'Henvendelsen er utilgjengelig.' }
let state, queue, kind, focusReturn, latestNotice = null, latestCards = '', generation = 0, polling = false
let sound, registration, sending = false, serverAt = 0, observedAt = 0

function say(text) { if ($('#status').textContent !== text) $('#status').textContent = text }
function add(parent, tag, text, className) {
  const el = document.createElement(tag)
  if (text !== undefined) el.textContent = text
  if (className) el.className = className
  parent.append(el)
  return el
}
function options(element, people, empty) {
  element.replaceChildren()
  if (empty) element.add(new Option(empty, ''))
  for (const p of people) element.add(new Option(names[p], p))
}
function setRecipients(list, preselected) {
  $('#recipients').replaceChildren()
  for (const p of list) {
    const label = add($('#recipients'), 'label')
    const input = add(label, 'input')
    input.type = 'checkbox'
    input.name = 'recipient'
    input.value = p
    input.checked = preselected === p
    label.append(names[p])
  }
}
const now = () => Math.floor(serverAt + performance.now() - observedAt)
const fmtTime = (time, zone) => new Intl.DateTimeFormat('nb-NO', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(time)

async function http(path, body) {
  const result = await fetch(path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' })
  if (result.status >= 500) throw new Error('Server unavailable')
  return result.json()
}
function actionButton(area, text, key, handler, primary = false) {
  const b = add(area, 'button', text, primary ? 'primary' : undefined)
  b.type = 'button'
  b.dataset.key = key
  b.addEventListener('click', handler)
  return b
}
function closeCompose() {
  $('#composer').hidden = true
  focusReturn?.focus()
}
function showCompose(what, preselected, trigger) {
  if (queue.get()) { say('Sjekk forrige forsøk først.'); $('#retry').focus(); return }
  focusReturn = trigger ?? document.activeElement
  kind = what
  $('#compose-title').textContent = titles[kind]
  $('#compose-form').reset()
  const plan = kind === 'plan'
  $('#recipient-group').hidden = plan
  $('#note-row').hidden = plan || kind === 'check'
  $('#important-row').hidden = kind !== 'message'
  $('#prompt-row').hidden = kind !== 'check'
  $('#schedule-fields').hidden = !plan
  $('#send').textContent = plan ? 'Opprett avtale' : kind === 'help' ? 'Send hjelpemelding' : 'Send'
  options($('#subject'), [state.actor, ...state.people])
  options($('#contact'), state.people, 'Ingen')
  setRecipients(state.people, preselected)
  if (plan) $('#deadline').value = localAt(now() + 15 * 60_000, 'Europe/Oslo')
  $('#composer').hidden = false
  $('#composer').querySelector('fieldset:not([hidden]) input, #schedule-fields:not([hidden]) select')?.focus()
}
function composeCommand() {
  const ids = [...document.querySelectorAll('input[name=recipient]:checked')].map(x => x.value)
  const command = {
    action: 'create', kind, to: ids, text: $('#note').value, attention: $('#important').checked,
    validUntil: now() + 5 * 60_000, record: crypto.randomUUID(),
  }
  if (kind === 'check') command.prompt = $('#prompt').value
  if (kind === 'plan') {
    command.timing = { at: $('#deadline').value.trim(), zone: $('#zone').value.trim(), graceMinutes: Number($('#grace').value) }
    scheduleInstant(command.timing.at, command.timing.zone)
    Object.assign(command, {
      prompt: $('#template').value, subject: $('#subject').value, contact: $('#contact').value || null,
      activityLabel: $('#activity').value, followUp: $('#follow-up').checked,
    })
  } else if (!ids.length) throw new Error('Recipient required')
  if (kind === 'message' && !command.text.trim()) throw new Error('Text required')
  return command
}
function renderPending() { $('#pending-actions').hidden = !(queue?.get()) }
async function retry() {
  if (sending || !queue) return null
  sending = true
  const account = generation
  try {
    const reply = await queue.retry({
      now: now(), send: cmd => http('/actions', cmd),
      lookup: op => http('/receipt?op=' + encodeURIComponent(op)),
    })
    if (account !== generation) return null
    if (reply.code === 'accepted') say('Registrert')
    else if (reply.code !== 'empty') say(failures[reply.code] ?? 'Sjekk det du har valgt.')
    renderPending()
    await refresh()
    return reply
  } finally { sending = false }
}
async function send(command, after) {
  if (sending || !queue) return
  const account = generation
  try {
    queue.save({ ...command, op: crypto.randomUUID(), actor: state.actor, workspace: state.workspace }, now() + 5 * 60_000)
  } catch { say('Sjekk forrige forsøk først.'); return }
  renderPending()
  const reply = await retry()
  if (account === generation && reply?.code === 'accepted') after?.()
}
function card(record, area) {
  const panel = add(area, 'article', undefined, 'card' + (record.urgent && record.status === 'open' ? ' urgent' : ''))
  panel.dataset.record = record.id
  const label = record.kind === 'help' ? 'Hjelp ønskes' : record.kind === 'message' ? (record.urgent ? 'Viktig melding' : 'Melding') :
    record.kind === 'plan' ? (record.prompt === 'arrived' ? 'Framme innen' : 'Tilbake innen') : prompts[record.prompt]
  add(panel, 'h3', label)
  const by = record.sender ? names[record.sender] : ''
  const time = record.timing ? fmtTime(record.timing.due, record.timing.zone) : ''
  const details = [by, time, record.activityLabel, statusText[record.status]].filter(Boolean)
  if (details.length) add(panel, 'p', details.join(' · '), 'quiet')
  if (record.text) add(panel, 'p', record.text)
  if (record.audience.length) add(panel, 'p', 'Til ' + record.audience.map(p => names[p]).join(', '), 'quiet')
  if (record.response) add(panel, 'p', replies[record.response])
  if (record.plan?.subject) add(panel, 'p', 'Deltaker · ' + names[record.plan.subject], 'quiet')
  if (record.plan?.contact && record.role !== 'contact') add(panel, 'p', 'Kontakt · ' + names[record.plan.contact], 'quiet')
  if (record.helper) add(panel, 'p', 'Avtalt med ' + names[record.helper])
  if (record.responses.length) add(panel, 'p', record.responses.map(r => names[r.user] + ' · ' + replies[r.value]).join(', '), 'quiet')
  if (record.kind === 'check' && record.role === 'sender' && record.status === 'open') {
    const waiting = record.audience.filter(p => !record.responses.some(r => r.user === p))
    if (waiting.length) add(panel, 'p', 'Venter på ' + waiting.map(p => names[p]).join(', '), 'quiet')
  }
  if (['cancelled', 'expired', 'resolved', 'withdrawn'].includes(record.status)) return
  const group = add(panel, 'div', undefined, 'actions')
  const respond = (text, action, extra = {}, primary = false, after) => actionButton(group, text,
    action + (extra.answer ?? extra.helper ?? ''), () => send({ action, record: record.id, ...extra }, after), primary)
  const activeSubject = ['scheduled', 'due', 'overdue'].includes(record.status) && record.role === 'subject'
  if ((record.kind === 'check' && record.role === 'recipient') || activeSubject) {
    const primary = record.prompt === 'arrived' ? 'arrived' : 'ok'
    respond(replies[primary], 'answer', { answer: primary }, true)
    respond(replies.delayed, 'answer', { answer: 'delayed' })
    respond(replies.contact_me, 'answer', { answer: 'contact_me' })
    respond(replies.need_help, 'answer', { answer: 'need_help' }, false, () => showCompose('help', record.sender))
  }
  if (record.kind === 'help' && record.role === 'recipient') {
    if (!record.response) respond('Sett', 'ack')
    if (record.response !== 'offer') respond('Jeg kan hjelpe', 'offer', {}, true)
    else respond('Trekk tilbudet', 'withdraw_offer')
  }
  if (record.kind === 'help' && record.role === 'sender') {
    for (const offer of record.responses.filter(r => r.value === 'offer' && !record.helper)) {
      respond('Bekreft ' + names[offer.user], 'confirm', { helper: offer.user }, true)
    }
    respond('Ferdig', 'resolve')
  }
  if (record.kind === 'plan' && (record.role === 'subject' && record.status === 'proposed' || record.role === 'contact' && record.status === 'invited')) {
    respond('Godta', 'agree', {}, true)
  }
  if (record.kind === 'plan' && ['contact', 'subject'].includes(record.role)) respond('Trekk meg', 'leave')
  if (record.kind === 'plan' && record.status === 'overdue' && ['organizer', 'contact'].includes(record.role) && record.plan.subject) {
    actionButton(group, 'Følg opp', 'follow-up', () => showCompose('message', record.plan.subject))
  }
  if (activeSubject) {
    const form = add(panel, 'details')
    add(form, 'summary', 'Flytt frist')
    const title = add(form, 'label', 'Ny frist (lokal tid og UTC-avvik)')
    const newAt = add(title, 'input')
    newAt.value = localAt(record.timing.due + 15 * 60_000, record.timing.zone)
    actionButton(form, 'Lagre ny frist', 'extend', () => {
      const timing = { ...record.timing, at: newAt.value.trim(), graceMinutes: record.timing.grace }
      try { scheduleInstant(timing.at, timing.zone) } catch { say('Sjekk tidspunkt og tidssone.'); return }
      send({ action: 'extend', record: record.id, revision: record.rev, timing })
    })
  }
  if (['sender', 'organizer', 'subject'].includes(record.role) && record.kind !== 'message' && record.status !== 'responded') respond('Avlys', 'cancel')
}
function renderInbox() {
  const serialized = JSON.stringify(state.records)
  if (serialized === latestCards) return
  latestCards = serialized
  const old = document.activeElement
  const oldCard = old?.closest('[data-record]')
  // Do not erase a person's edit in the deadline input during background refresh.
  if (old?.tagName === 'INPUT' && oldCard) { latestCards = ''; return }
  const area = $('#inbox')
  area.replaceChildren()
  if (!state.records.length) add(area, 'p', 'Ingen henvendelser.', 'quiet')
  for (const record of state.records) card(record, area)
  if (oldCard) {
    const panel = area.querySelector('[data-record="' + CSS.escape(oldCard.dataset.record) + '"]')
    const button = old.dataset.key && panel?.querySelector('[data-key="' + CSS.escape(old.dataset.key) + '"]')
    ;(button || panel?.querySelector('button') || $('#refresh')).focus()
  }
}
async function notify() {
  const first = latestNotice === null
  const newest = Math.max(0, ...state.attention.map(a => a.sequence))
  const arrivals = first ? [] : state.attention.filter(a => a.sequence > latestNotice)
  latestNotice = Math.max(latestNotice ?? 0, newest)
  if (!arrivals.length) return
  say(arrivals.some(a => a.urgent) ? 'Ny hjelpemelding eller viktig melding' : 'Ny innsjekk')
  if (sound?.state === 'running' && document.visibilityState === 'visible' && arrivals.some(a => a.urgent)) {
    const tone = sound.createOscillator()
    const gain = sound.createGain()
    gain.gain.value = 0.08
    tone.frequency.value = 440
    tone.connect(gain).connect(sound.destination)
    tone.start()
    tone.stop(sound.currentTime + .18)
  }
  if (registration && globalThis.Notification?.permission === 'granted') {
    try { await registration.showNotification('Åpne Green Core', { tag: 'gc-lab-inbox' }) } catch { /* foreground card remains usable */ }
  }
}
async function refresh() {
  if (polling) return
  const requestGeneration = generation
  polling = true
  try {
    const snapshot = await http('/inbox')
    if (requestGeneration !== generation) return
    if (!snapshot.actor) {
      state = undefined; queue = undefined
      $('#workspace').hidden = true; $('#signed-out').hidden = false
      renderPending()
      return
    }
    if (!state || snapshot.actor !== state.actor) {
      $('#actor').value = snapshot.actor
      queue = pendingQueue(localStorage, snapshot)
      latestCards = ''; latestNotice = null
      options($('#block-person'), snapshot.people)
    }
    state = snapshot
    serverAt = snapshot.now
    observedAt = performance.now()
    $('#signed-out').hidden = true
    $('#workspace').hidden = false
    renderInbox()
    renderPending()
    await notify()
  } catch { if (state) say('Frakoblet. Oppdater når du er på nett.') }
  finally { polling = false }
}
$('#profile').addEventListener('submit', async event => {
  event.preventDefault()
  if (sending || polling) return
  generation++
  state = undefined; queue = undefined
  if (sound?.state === 'running') await sound.suspend()
  registration = undefined
  $('#sound').textContent = 'Slå på lyd i fanen'
  $('#notification').textContent = 'Slå på nettleservarsel'
  $('#composer').hidden = true; $('#workspace').hidden = true
  say('')
  try { await http('/session', { actor: $('#actor').value }); await refresh() }
  catch { say('Kunne ikke åpne testpersonen.') }
})
$('.actions[aria-label="Ny henvendelse"]').addEventListener('click', e => {
  if (e.target.dataset.compose) showCompose(e.target.dataset.compose, null, e.target)
})
$('#compose-form').addEventListener('submit', e => {
  e.preventDefault()
  try { send(composeCommand(), closeCompose) }
  catch { say('Sjekk mottakere og feltene i skjemaet.') }
})
$('#dismiss').onclick = closeCompose
$('#refresh').onclick = refresh
$('#retry').onclick = retry
$('#discard').onclick = () => { queue?.clear(); renderPending(); say('Fjernet fra denne nettleseren.') }
$('#sound').onclick = async () => {
  try {
    sound ??= new AudioContext()
    if ($('#sound').textContent === 'Slå av lyd i fanen') {
      await sound.suspend()
      $('#sound').textContent = 'Slå på lyd i fanen'
      say('Lyd i fanen er av.')
      return
    }
    await sound.resume()
    if (sound.state !== 'running') { say('Lyd er utilgjengelig.'); return }
    $('#sound').textContent = 'Slå av lyd i fanen'
    say('Lyd i fanen er på.')
  } catch { say('Lyd er utilgjengelig.') }
}
$('#notification').onclick = async () => {
  try {
    if (registration) {
      registration = undefined
      $('#notification').textContent = 'Slå på nettleservarsel'
      say('Nettleservarsel er av.')
      return
    }
    if (!('Notification' in globalThis) || !navigator.serviceWorker || await Notification.requestPermission() !== 'granted') {
      say('Nettleservarsel er utilgjengelig.')
      return
    }
    await navigator.serviceWorker.register('/worker.js')
    registration = await navigator.serviceWorker.ready
    $('#notification').textContent = 'Slå av nettleservarsel'
    say('Nettleservarsel er på.')
  } catch { say('Nettleservarsel er utilgjengelig.') }
}
$('#blocking').onsubmit = async event => {
  event.preventDefault()
  try {
    const result = await http('/block', { target: $('#block-person').value })
    say(result.code === 'accepted' ? 'Nye henvendelser er blokkert.' : 'Kunne ikke blokkere.')
  } catch { say('Kunne ikke blokkere.') }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh() })
setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 2000)
refresh()
