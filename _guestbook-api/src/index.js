// The guestbook's Worker. Visitors use /api/notes, Shumokh uses /admin.
import { admin } from './admin.js'
import { countNote, countTrap } from './limits.js'
import { add, byKey, countLive, getMode, list, publicNote, tidy } from './notes.js'
import { isAllowed, readNote } from './rules.js'
import { visitorOf } from './visitor.js'

const BODY_MAX = 4096
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return admin(request, env, url)

    const cors = corsFor(request, env, url)
    try {
      return await api(request, env, url, cors)
    } catch (error) {
      console.error(error)
      return json(500, { error: 'down' }, cors)
    }
  },

  async scheduled(_event, env) {
    await tidy(env.DB)
  },
}

async function api(request, env, url, cors) {
  if (url.pathname !== '/api/notes') return json(404, { error: 'not_found' }, cors)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method === 'GET') return read(request, env, url, cors)
  if (request.method === 'POST') return write(request, env, cors)
  return json(405, { error: 'not_found' }, { ...cors, allow: 'GET, POST, OPTIONS' })
}

async function read(request, env, url, cors) {
  const { success } = await env.RL_READ.limit({ key: await visitorOf(request, env) })
  if (!success) return slowDown(60, cors)

  const asked = Number(url.searchParams.get('limit') ?? 11)
  const limit = Number.isInteger(asked) ? Math.min(96, Math.max(1, asked)) : 11
  const before = url.searchParams.get('before')
  if (before && !/^\d{1,15}$/.test(before)) return json(400, { error: 'invalid', field: 'before' }, cors)

  const [page, total] = await Promise.all([list(env.DB, 'live', limit, before ? Number(before) : undefined), countLive(env.DB)])
  return json(200, { notes: page.notes.map(publicNote), total, next: page.next }, cors)
}

async function write(request, env, cors) {
  // Browsers always say which page is posting. Only the portfolio may.
  if (!cors['access-control-allow-origin']) return json(403, { error: 'wrong_origin' }, cors)

  const visitor = await visitorOf(request, env)
  const { success } = await env.RL_WRITE.limit({ key: visitor })
  if (!success) return slowDown(60, cors)

  const text = await readBody(request)
  if (text === null) return json(413, { error: 'too_big' }, cors)
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return json(400, { error: 'invalid', field: 'body' }, cors)
  }

  const { note, field } = readNote(body)

  // Somebody filled in the field people can't see. Say thank you and put the note
  // in the bin, where Shumokh can still find it if it was a person after all.
  if (typeof body?.website === 'string' && body.website.trim()) {
    const saved = note && (await countTrap(env.DB)) ? (await add(env.DB, note, 'deleted', true)).note : null
    const shown = saved ?? { id: crypto.randomUUID(), c: 0, n: '', t: '', ...note, at: new Date().toISOString() }
    return json(201, { note: publicNote(shown), status: 'waiting' }, cors)
  }

  if (!note) return json(400, { error: 'invalid', field }, cors)

  // A retry gets its first answer, whatever the limits and the switch say now.
  const first = await byKey(env.DB, note.key)
  if (first) return saved(200, first, cors)

  const mode = await getMode(env.DB)
  if (mode === 'closed') return json(503, { error: 'closed' }, cors)
  if (!isAllowed(note)) return json(422, { error: 'not_allowed' }, cors)

  const wait = await countNote(env.DB, visitor)
  if (wait) return slowDown(wait, cors)

  const added = await add(env.DB, note, mode === 'live' ? 'live' : 'waiting')
  return saved(added.isNew ? 201 : 200, added.note, cors)
}

// Hidden and deleted notes answer "waiting" too: the writer isn't told.
const saved = (code, note, cors) => json(code, { note: publicNote(note), status: note.status === 'live' ? 'live' : 'waiting' }, cors)

const slowDown = (seconds, cors) => json(429, { error: 'slow_down', retry_after: seconds }, { ...cors, 'retry-after': String(seconds) })

/** The body as text, or null once it passes the limit (it stops reading there). */
async function readBody(request) {
  if (!request.body) return ''
  const chunks = []
  let length = 0
  for await (const chunk of request.body) {
    length += chunk.length
    if (length > BODY_MAX) return null
    chunks.push(chunk)
  }
  return new Blob(chunks).text()
}

function corsFor(request, env, url) {
  const headers = { vary: 'Origin' }
  const origin = request.headers.get('origin')
  // Pages on this computer are welcome only while the Worker itself runs on it.
  const local = env.DEV === 'true' && LOCAL.test(url.origin) && LOCAL.test(origin ?? '')
  if (origin && (local || env.ALLOWED_ORIGINS.split(',').includes(origin))) {
    headers['access-control-allow-origin'] = origin
    headers['access-control-allow-methods'] = 'GET, POST, OPTIONS'
    headers['access-control-allow-headers'] = 'content-type'
    headers['access-control-max-age'] = '86400'
  }
  return headers
}

const json = (status, body, headers) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headers,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    },
  })
