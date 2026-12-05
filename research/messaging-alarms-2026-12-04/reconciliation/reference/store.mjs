import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { scheduleInstant } from './time.mjs'

const MINUTE = 60_000
const DAY = 1440 * MINUTE
const id = x => typeof x === 'string' && /^[a-z0-9-]{1,64}$/.test(x)
const safeText = (x, max) => typeof x === 'string' && x.trim().length <= max && !/[\p{Cc}\p{Bidi_Control}]/u.test(x)
const prompts = new Set(['ok', 'check_in', 'arrived', 'need_help', 'expected_return'])
const answers = new Set(['ok', 'arrived', 'delayed', 'contact_me', 'need_help'])
const kinds = new Set(['message', 'help', 'check', 'plan'])
const actions = new Set(['create', 'agree', 'leave', 'answer', 'ack', 'offer', 'withdraw_offer', 'confirm', 'cancel', 'resolve', 'extend'])
const err = code => ({ code })
const forbidden = () => err('unavailable')
const closed = e => ['cancelled', 'resolved', 'withdrawn'].includes(e.state)
const audienceRef = party => party.user + '@' + party.generation

function when(x, now) {
  let due
  try { due = scheduleInstant(x?.at, x?.zone) } catch { return null }
  const grace = x?.graceMinutes
  if (!Number.isInteger(grace) || grace < 1 || grace > 60 || due <= now || due > now + 7 * DAY) return null
  return { at: x.at, zone: x.zone, due, grace, closeAt: due + grace * MINUTE + 120 * MINUTE }
}

function normalize(raw) {
  if (!raw || ![raw.op, raw.workspace, raw.record].every(id) || !actions.has(raw.action)) return null
  const command = { op: raw.op, workspace: raw.workspace, record: raw.record, action: raw.action }
  if (raw.action === 'create') {
    if (!kinds.has(raw.kind) || !Array.isArray(raw.to) || raw.to.length > 8 ||
        !raw.to.every(id) || new Set(raw.to).size !== raw.to.length ||
        !safeText(raw.text ?? '', 280) || !Number.isSafeInteger(raw.validUntil) ||
        (raw.kind === 'message' && !raw.text?.trim())) return null
    return {
      ...command, kind: raw.kind, to: [...raw.to].sort(), text: (raw.text ?? '').trim(),
      prompt: raw.prompt ?? null, subject: raw.subject ?? null, contact: raw.contact ?? null,
      timing: raw.timing ? { at: raw.timing.at, zone: raw.timing.zone, graceMinutes: raw.timing.graceMinutes } : null,
      followUp: raw.followUp === true, activityLabel: raw.activityLabel ?? null, validUntil: raw.validUntil,
      attention: raw.attention === true,
    }
  }
  if (raw.action === 'answer') return answers.has(raw.answer) ? { ...command, answer: raw.answer } : null
  if (raw.action === 'confirm') return id(raw.helper) ? { ...command, helper: raw.helper } : null
  if (raw.action === 'extend') return raw.timing && Number.isInteger(raw.revision)
    ? { ...command, revision: raw.revision, timing: { at: raw.timing.at, zone: raw.timing.zone, graceMinutes: raw.timing.graceMinutes } }
    : null
  return command
}

export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec([
      'PRAGMA busy_timeout=1500',
      'PRAGMA foreign_keys=ON',
      'CREATE TABLE IF NOT EXISTS membership(ws TEXT, person TEXT, generation INTEGER NOT NULL, active INTEGER NOT NULL, PRIMARY KEY(ws, person))',
      'CREATE TABLE IF NOT EXISTS blocks(ws TEXT, owner TEXT, sender TEXT, PRIMARY KEY(ws, owner, sender))',
      'CREATE TABLE IF NOT EXISTS entries(ws TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(ws, id))',
      'CREATE TABLE IF NOT EXISTS receipts(ws TEXT, person TEXT, generation INTEGER, op TEXT, record TEXT NOT NULL, digest TEXT NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY(ws, person, generation, op))',
      'CREATE TABLE IF NOT EXISTS jobs(ws TEXT, record TEXT, schedule_rev INTEGER, purpose TEXT, target TEXT, generation INTEGER, run_at INTEGER, state TEXT NOT NULL, PRIMARY KEY(ws,record,schedule_rev,purpose,target), FOREIGN KEY(ws, record) REFERENCES entries(ws,id) ON DELETE CASCADE)',
      'CREATE TABLE IF NOT EXISTS attention(seq INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT, record TEXT, person TEXT, generation INTEGER, purpose TEXT, created INTEGER, schedule_rev INTEGER, FOREIGN KEY(ws, record) REFERENCES entries(ws,id) ON DELETE CASCADE)',
      "CREATE INDEX IF NOT EXISTS pending_jobs ON jobs(run_at) WHERE state='pending'",
    ].join('; '))
  }
  close() { this.db.close() }
  tx(work) {
    this.db.exec('BEGIN IMMEDIATE')
    try { const value = work(); this.db.exec('COMMIT'); return value }
    catch (error) { this.db.exec('ROLLBACK'); throw error }
  }
  member(ws, user, active) {
    this.db.prepare('INSERT INTO membership VALUES (?,?,1,?) ON CONFLICT DO UPDATE SET generation=generation+(active<>excluded.active),active=excluded.active')
      .run(ws, user, Number(active))
  }
  current(ws, user) {
    const row = this.db.prepare('SELECT generation FROM membership WHERE ws=? AND person=? AND active=1').get(ws, user)
    return row ? { user, generation: row.generation } : null
  }
  roster(ws, actor) {
    if (!this.current(ws, actor)) return []
    return this.db.prepare('SELECT person FROM membership WHERE ws=? AND active=1 AND person<>? ORDER BY person')
      .all(ws, actor).map(x => x.person)
  }
  active(ws, party) { return Boolean(party && this.current(ws, party.user)?.generation === party.generation) }
  block(ws, owner, sender) {
    if (owner === sender || !this.current(ws, owner) || !this.current(ws, sender)) return forbidden()
    this.db.prepare('INSERT OR IGNORE INTO blocks VALUES (?,?,?)').run(ws, owner, sender)
    return { code: 'accepted' }
  }
  blocked(ws, owner, sender) {
    return Boolean(this.db.prepare('SELECT 1 FROM blocks WHERE ws=? AND owner=? AND sender=?').get(ws, owner, sender))
  }
  entry(ws, record) {
    const row = this.db.prepare('SELECT body FROM entries WHERE ws=? AND id=?').get(ws, record)
    return row ? JSON.parse(row.body) : null
  }
  save(entry) {
    this.db.prepare('INSERT INTO entries VALUES (?,?,?) ON CONFLICT DO UPDATE SET body=excluded.body')
      .run(entry.ws, entry.id, JSON.stringify(entry))
  }
  party(entry, person) {
    return this.active(entry.ws, person) && entry.parties.find(p => p.user === person.user && p.generation === person.generation)
  }
  visible(entry, person, now) {
    if (!entry || !person || entry.purgeAt <= now || !this.party(entry, person)) return false
    const p = this.party(entry, person)
    const subject = entry.parties.find(candidate => candidate.role === 'subject')
    return p.role !== 'contact' || (entry.roleState.subject === 'agreed' && entry.state !== 'withdrawn' && this.active(entry.ws, subject))
  }
  project(entry, person, now) {
    if (!this.visible(entry, person, now)) return null
    const mine = this.party(entry, person)
    const isSender = mine.role === 'sender' || mine.role === 'organizer'
    const subject = entry.parties.find(p => p.role === 'subject')
    const responses = entry.responses.filter(r => this.active(entry.ws, r.party))
    const helper = entry.helper && this.active(entry.ws, entry.helper) ? entry.helper.user : null
    const accepted = entry.roleState.subject === 'agreed' && this.active(entry.ws, subject)
    const scheduled = entry.kind === 'plan' && accepted && !closed(entry)
    const contactInvited = mine.role === 'contact' && entry.roleState.contact === 'invited'
    const subjectResponse = (scheduled || mine.role !== 'contact') && !contactInvited ? responses.at(0)?.value : null
    let status = entry.state
    if (entry.kind === 'plan' && !closed(entry)) {
      status = contactInvited ? (now >= entry.timing.due || responses.length ? 'expired' : 'invited') :
        !accepted ? (now >= entry.timing.due ? 'expired' : 'proposed') : subjectResponse ? 'responded' :
        now >= entry.timing.closeAt ? 'expired' :
        now >= entry.timing.due + entry.timing.grace * MINUTE ? 'overdue' :
        now >= entry.timing.due ? 'due' : 'scheduled'
    } else if (!closed(entry) && now >= entry.expires) status = 'expired'
    const sender = entry.creator
    return {
      id: entry.id, kind: entry.kind, role: mine.role, status, rev: entry.rev,
      sender: this.active(entry.ws, sender) ? sender.user : null, created: entry.created,
      text: entry.text, urgent: entry.attention, prompt: entry.prompt, timing: entry.timing,
      activityLabel: contactInvited ? null : entry.activityLabel,
      audience: isSender && entry.kind !== 'plan' ? entry.parties.filter(p => p.role === 'recipient' && this.active(entry.ws, p)).map(p => p.user) : [],
      response: entry.kind === 'plan' ? subjectResponse ?? null :
        responses.find(r => r.party.user === mine.user)?.value ?? null,
      respondedAt: entry.kind === 'plan' && subjectResponse ? responses[0].at : null,
      responses: isSender && entry.kind !== 'plan' ? responses.map(r => ({ user: r.party.user, value: r.value, at: r.at })) : [],
      helper: isSender ? helper : helper === mine.user ? mine.user : null,
      plan: entry.kind === 'plan' ? {
        subject: this.active(entry.ws, subject) ? subject.user : null,
        contact: entry.parties.find(p => p.role === 'contact' && this.active(entry.ws, p))?.user ?? null,
        contactState: entry.roleState.contact ?? null,
        missedNoticeOptIn: entry.followUp,
      } : null,
    }
  }
  read(ws, actor, record, now) { return this.project(this.entry(ws, record), this.current(ws, actor), now) }
  receipt(ws, actor, op, now) {
    const p = this.current(ws, actor)
    if (!p) return null
    const row = this.db.prepare('SELECT record,rev FROM receipts WHERE ws=? AND person=? AND generation=? AND op=?')
      .get(ws, actor, p.generation, op)
    return row && this.visible(this.entry(ws, row.record), p, now) ? { code: 'accepted', rev: row.rev } : null
  }
  list(ws, actor, now) {
    const person = this.current(ws, actor)
    if (!person) return []
    return this.db.prepare('SELECT body FROM entries WHERE ws=? ORDER BY rowid DESC').all(ws)
      .map(row => this.project(JSON.parse(row.body), person, now)).filter(Boolean).slice(0, 50)
  }

  apply(actor, raw, now) {
    const c = normalize(raw)
    if (!c || !Number.isSafeInteger(now)) return err('invalid')
    const digest = createHash('sha256').update(JSON.stringify(c)).digest('hex')
    return this.tx(() => {
      const person = this.current(c.workspace, actor)
      if (!person) return forbidden()
      const entry = this.entry(c.workspace, c.record)
      const prior = this.db.prepare('SELECT * FROM receipts WHERE ws=? AND person=? AND generation=? AND op=?')
        .get(c.workspace, actor, person.generation, c.op)
      if (prior) {
        if (prior.record !== c.record || !this.visible(entry, person, now)) return forbidden()
        return prior.digest === digest ? { code: 'accepted', rev: prior.rev, replay: true } : err('operation_changed')
      }
      const result = c.action === 'create' ? this.create(c, person, now, entry) : this.change(c, person, now, entry)
      if (result.code === 'accepted') {
        this.db.prepare('INSERT INTO receipts VALUES (?,?,?,?,?,?,?)')
          .run(c.workspace, actor, person.generation, c.op, c.record, digest, result.rev)
      }
      return result
    })
  }

  create(c, person, now, existing) {
    if (existing) return forbidden()
    const maxWindow = c.kind === 'help' ? 20 * MINUTE : 10 * MINUTE
    if (c.validUntil <= now || c.validUntil > now + maxWindow) return err('expired_draft')
    const ws = c.workspace
    const recent = this.db.prepare("SELECT count(*) AS total FROM entries WHERE ws=? AND json_extract(body,'$.creator.user')=? AND json_extract(body,'$.creator.generation')=? AND json_extract(body,'$.created')>?")
      .get(ws, person.user, person.generation, now - 10 * MINUTE)
    if (recent.total >= 8) return err('slow_down')
    const targets = c.to.map(user => this.current(ws, user))
    if (targets.some(p => !p || p.user === person.user || this.blocked(ws, p.user, person.user))) return err('choose_other_recipients')
    let parties = [{ ...person, role: 'sender' }, ...targets.map(p => ({ ...p, role: 'recipient' }))]
    let timing = null
    if (c.kind === 'plan') {
      const subject = this.current(ws, c.subject)
      const contact = c.contact ? this.current(ws, c.contact) : null
      timing = when(c.timing, now)
      if (!subject || !timing || c.to.length || (c.contact && !contact) ||
          (contact && [person.user, subject.user].includes(contact.user)) ||
          this.blocked(ws, subject.user, person.user) ||
          (contact && this.blocked(ws, contact.user, person.user)) ||
          (c.followUp && !contact) ||
          (c.activityLabel !== null && !safeText(c.activityLabel, 80))) return err('invalid_plan')
      parties = [
        { ...person, role: person.user === subject.user ? 'subject' : 'organizer' },
        ...(person.user === subject.user ? [] : [{ ...subject, role: 'subject' }]),
        ...(contact ? [{ ...contact, role: 'contact' }] : []),
      ]
    } else if (!targets.length || (c.kind === 'check' && (!prompts.has(c.prompt) || c.prompt === 'expected_return'))) {
      return err('invalid_recipients_or_prompt')
    }

    const entry = {
      ws, id: c.record, kind: c.kind, created: now, creator: person, rev: 1, scheduleRev: 1, parties,
      timing, state: 'open', responses: [], helper: null,
      text: c.kind === 'check' || c.kind === 'plan' ? '' : c.text,
      prompt: c.kind === 'plan' ? (c.prompt === 'arrived' ? 'arrived' : 'expected_return') : c.kind === 'check' ? c.prompt : null,
      activityLabel: c.kind === 'plan' && c.activityLabel?.trim() ? c.activityLabel.trim() : null,
      roleState: { subject: parties[0].role === 'subject' ? 'agreed' : 'invited', contact: c.contact ? 'invited' : null },
      followUp: c.kind === 'plan' && c.followUp, attention: c.kind === 'help' || (c.kind === 'message' && c.attention),
      expires: c.kind === 'help' ? now + 20 * MINUTE : now + DAY,
      purgeAt: timing ? timing.closeAt + DAY : now + 2 * DAY,
    }
    this.save(entry)
    if (entry.kind === 'plan') this.schedule(entry, now)
    if (entry.attention || entry.kind === 'check') for (const p of parties.slice(1)) this.nudge(entry, p, 'incoming', now)
    return { code: 'accepted', rev: entry.rev }
  }

  change(c, person, now, entry) {
    if (!this.visible(entry, person, now)) return forbidden()
    const mine = this.party(entry, person)
    const effective = this.project(entry, person, now)
    if (closed(entry) || effective.status === 'expired') return err('closed')
    if (entry.kind === 'plan' && effective.status === 'responded' && c.action !== 'leave') return err('closed')
    const role = mine.role
    if (c.action === 'cancel' && ['sender', 'organizer', 'subject'].includes(role)) {
      entry.state = 'cancelled'
      entry.scheduleRev++
    } else if (entry.kind === 'plan') {
      const failure = this.changePlan(c, entry, mine, effective, now)
      if (failure) return failure
    } else if (entry.kind === 'help') {
      const failure = this.changeHelp(c, entry, mine, now)
      if (failure) return failure
    } else if (entry.kind === 'check' && c.action === 'answer' && role === 'recipient') {
      if (c.answer === 'arrived' && entry.prompt !== 'arrived') return err('invalid_response')
      this.respond(entry, mine, c.answer, now)
    } else return forbidden()
    entry.rev++
    this.save(entry)
    if (entry.kind === 'plan') this.schedule(entry, now)
    return { code: 'accepted', rev: entry.rev }
  }

  respond(entry, mine, value, now) {
    entry.responses = entry.responses.filter(r => audienceRef(r.party) !== audienceRef(mine))
    entry.responses.push({ party: mine, value, at: now })
  }

  changeHelp(c, entry, mine, now) {
    const last = entry.responses.find(r => audienceRef(r.party) === audienceRef(mine))?.value
    if (mine.role === 'recipient' && c.action === 'ack' && last !== 'offer') this.respond(entry, mine, 'ack', now)
    else if (mine.role === 'recipient' && c.action === 'offer') this.respond(entry, mine, 'offer', now)
    else if (mine.role === 'recipient' && c.action === 'withdraw_offer' && last === 'offer') {
      this.respond(entry, mine, 'ack', now)
      if (entry.helper?.user === mine.user) entry.helper = null
    } else if (mine.role === 'sender' && c.action === 'confirm') {
      const offered = entry.responses.find(r => r.party.user === c.helper && this.active(entry.ws, r.party) && r.value === 'offer')
      if (!offered) return err('offer_required')
      if (entry.helper && this.active(entry.ws, entry.helper) && entry.helper.user !== c.helper) return err('already_confirmed')
      entry.helper = offered.party
    } else if (mine.role === 'sender' && c.action === 'resolve') entry.state = 'resolved'
    else return forbidden()
    return null
  }

  changePlan(c, entry, mine, effective, now) {
    const role = mine.role
    const consentRole = role === 'subject' || role === 'contact'
    if (consentRole && c.action === 'agree' && entry.roleState[role] === 'invited') {
      if (entry.timing.due <= now) return err('deadline_passed')
      entry.roleState[role] = 'agreed'
    } else if (consentRole && c.action === 'leave') {
      if (role === 'subject') { entry.state = 'withdrawn'; entry.scheduleRev++ }
      else {
        entry.roleState.contact = 'left'
        entry.parties = entry.parties.filter(p => p.role !== 'contact')
      }
    } else if (role === 'subject' && c.action === 'answer' && entry.roleState.subject === 'agreed' && effective.status !== 'responded') {
      if (c.answer === 'arrived' && entry.prompt !== 'arrived') return err('invalid_response')
      this.respond(entry, mine, c.answer, now)
    } else if (role === 'subject' && c.action === 'extend' && ['scheduled', 'due', 'overdue'].includes(effective.status)) {
      if (c.revision !== entry.rev) return err('refresh_first')
      const timing = when(c.timing, now)
      if (!timing || timing.due <= entry.timing.due || timing.due > entry.created + 7 * DAY ||
          timing.zone !== entry.timing.zone || timing.grace !== entry.timing.grace) return err('invalid_extension')
      entry.timing = timing
      entry.scheduleRev++
      entry.purgeAt = timing.closeAt + DAY
    } else return forbidden()
    return null
  }

  schedule(e, now) {
    const subject = e.parties.find(p => p.role === 'subject')
    if (closed(e) || !this.active(e.ws, subject) || e.roleState.subject !== 'agreed' || e.responses.length) return
    const enqueue = (target, purpose, runAt) => this.db.prepare('INSERT OR IGNORE INTO jobs VALUES (?,?,?,?,?,?,?,?)')
      .run(e.ws, e.id, e.scheduleRev, purpose, target.user, target.generation, runAt, 'pending')
    enqueue(subject, 'due', Math.max(now, e.timing.due))
    const contact = e.parties.find(p => p.role === 'contact')
    if (e.followUp && e.roleState.contact === 'agreed' && this.active(e.ws, contact)) {
      enqueue(contact, 'missing', e.timing.due + e.timing.grace * MINUTE)
    }
  }
  nudge(e, p, purpose, now) {
    this.db.prepare('INSERT INTO attention(ws,record,person,generation,purpose,created,schedule_rev) VALUES (?,?,?,?,?,?,?)')
      .run(e.ws, e.id, p.user, p.generation, purpose, now, e.scheduleRev)
  }
  tick(now) {
    return this.tx(() => {
      const jobs = this.db.prepare("SELECT * FROM jobs WHERE state='pending' AND run_at<=? ORDER BY run_at LIMIT 50").all(now)
      let nudges = 0
      for (const job of jobs) {
        const e = this.entry(job.ws, job.record)
        const p = { user: job.target, generation: job.generation }
        const subject = e.parties.find(x => x.role === 'subject')
        const lateDue = job.purpose === 'due' && now >= e.timing.due + e.timing.grace * MINUTE
        const valid = !closed(e) && e.scheduleRev === job.schedule_rev && !lateDue &&
          now < e.timing.closeAt && e.roleState.subject === 'agreed' && this.active(e.ws, subject) &&
          this.party(e, p) && !e.responses.length &&
          (job.purpose !== 'missing' || e.followUp && e.roleState.contact === 'agreed')
        if (valid) { this.nudge(e, p, job.purpose, now); nudges++ }
        this.db.prepare('UPDATE jobs SET state=? WHERE ws=? AND record=? AND schedule_rev=? AND purpose=? AND target=?')
          .run(valid ? 'emitted' : 'suppressed', job.ws, job.record, job.schedule_rev, job.purpose, job.target)
      }
      return nudges
    })
  }
  notices(ws, actor, now) {
    const person = this.current(ws, actor)
    if (!person) return []
    return this.db.prepare('SELECT * FROM attention WHERE ws=? AND person=? AND generation=? ORDER BY seq DESC LIMIT 50')
      .all(ws, actor, person.generation).filter(x => {
        const entry = this.entry(ws, x.record)
        const view = this.project(entry, person, now)
        if (!view || closed(entry) || ['expired', 'responded'].includes(view.status) || entry.scheduleRev !== x.schedule_rev) return false
        return x.purpose !== 'due' || view.status === 'due'
      }).map(x => ({ sequence: x.seq, purpose: x.purpose, id: x.record, urgent: this.entry(ws, x.record).attention }))
  }
}
