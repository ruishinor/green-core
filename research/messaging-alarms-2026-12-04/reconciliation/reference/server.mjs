// Loopback-only browser lab with synthetic profiles. No external sending.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { Store } from './store.mjs'

const people = new Set(['ada', 'bo', 'liv', 'kim', 'eli'])
const ws = 'tur'
const scopes = { ada: ws, bo: ws, liv: ws, kim: ws, eli: 'annet' }
const files = new Map([
  ['/', ['web/index.html', 'text/html']],
  ['/app.mjs', ['web/app.mjs', 'text/javascript']],
  ['/app.css', ['web/app.css', 'text/css']],
  ['/worker.js', ['web/worker.js', 'text/javascript']],
  ['/time.mjs', ['time.mjs', 'text/javascript']],
  ['/pending.mjs', ['pending.mjs', 'text/javascript']],
])

function json(res, status, result) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(result))
}
async function body(req) {
  if (req.headers['content-type'] !== 'application/json') throw new Error('Expected JSON')
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > 4096) return null
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function lab({ file = ':memory:', now = Date.now, interval = 500 } = {}) {
  const store = new Store(file)
  const sessions = new Map()
  const gate = store.db.prepare('SELECT count(*) AS n FROM membership').get()
  if (!gate.n) for (const p of people) store.member(scopes[p], p, true)
  const dispatch = async (req, res, origin) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    const authority = new URL(origin).host
    if (req.headers.host !== authority) return json(res, 404, { code: 'unavailable' })
    if (req.method === 'POST' && req.headers.origin !== origin) return json(res, 403, { code: 'unavailable' })
    try {
      const url = new URL(req.url, origin)
      const path = url.pathname
      if (req.method === 'GET' && files.has(path)) {
        const [file, type] = files.get(path)
        const data = await readFile(new URL(file, import.meta.url))
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
        return res.end(data)
      }
      const session = req.headers.cookie?.split('; ').find(x => x.startsWith('lab='))?.slice(4)
      const person = sessions.get(session)
      if (req.method === 'POST' && path === '/session') {
        const input = await body(req)
        if (!people.has(input?.actor)) return json(res, 400, { code: 'invalid' })
        sessions.delete(session)
        if (sessions.size >= 60) sessions.delete(sessions.keys().next().value)
        const token = randomUUID()
        sessions.set(token, input.actor)
        res.setHeader('Set-Cookie', 'lab=' + token + '; HttpOnly; SameSite=Strict; Path=/')
        return json(res, 200, { actor: input.actor })
      }
      if (!person || !people.has(person)) return json(res, 401, { code: 'unavailable' })
      const workspace = scopes[person]
      const instant = now()
      if (req.method === 'GET' && path === '/inbox') return json(res, 200, {
        actor: person, workspace, now: instant,
        people: store.roster(workspace, person),
        records: store.list(workspace, person, instant), attention: store.notices(workspace, person, instant),
      })
      if (req.method === 'GET' && path === '/record') {
        const item = store.read(workspace, person, url.searchParams.get('id'), instant)
        return json(res, item ? 200 : 404, item ?? { code: 'unavailable' })
      }
      if (req.method === 'GET' && path === '/receipt') {
        const receipt = store.receipt(workspace, person, url.searchParams.get('op'), instant)
        return json(res, receipt ? 200 : 404, receipt ?? { code: 'unavailable' })
      }
      if (req.method === 'POST' && path === '/actions') {
        const input = await body(req)
        if (!input || input.actor !== person || input.workspace !== workspace) return json(res, 403, { code: 'unavailable' })
        const result = store.apply(person, input, instant)
        return json(res, result.code === 'accepted' ? 200 : 409, result)
      }
      if (req.method === 'POST' && path === '/block') {
        const input = await body(req)
        const result = store.block(workspace, person, input?.target)
        return json(res, result.code === 'accepted' ? 200 : 409, result)
      }
      return json(res, 404, { code: 'unavailable' })
    } catch {
      if (!res.headersSent) return json(res, 400, { code: 'invalid' })
      res.end()
    }
  }
  const server = createServer((req, res) => dispatch(req, res, 'http://127.0.0.1:' + server.address().port))
  const timer = interval ? setInterval(() => {
    try { store.tick(now()) } catch { console.error('Schedule tick failed') }
  }, interval) : null
  return {
    store,
    server,
    dispatch,
    listen: (port = 0) => new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port))
    }),
    close: () => new Promise(resolve => {
      if (timer) clearInterval(timer)
      if (server.listening) server.close(() => { store.close(); resolve() })
      else { store.close(); resolve() }
    }),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const instance = lab({ file: process.argv[3] ?? 'gc-synthetic.sqlite' })
  console.log('Synthetic inbox: ' + await instance.listen(Number(process.argv[2] ?? 4176)))
  process.once('SIGINT', async () => { await instance.close(); process.exit(0) })
}
