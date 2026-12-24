import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SITE, start } from './server.js'

const it = start()

test('a new note waits for approval and is not public', async () => {
  const { status, body } = await it.send({ n: ' Nora ', t: 'Hello\nthere' })
  assert.equal(status, 201)
  assert.equal(body.status, 'waiting')
  assert.deepEqual(Object.keys(body.note).sort(), ['at', 'c', 'id', 'n', 't'])
  assert.equal(body.note.n, 'Nora')
  assert.equal(body.note.t, 'Hello there')
  assert.match(body.note.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
  assert.deepEqual((await it.read()).body, { notes: [], total: 0, next: null })
})

test('with approval off a note is live at once', async () => {
  await it.mode('live')
  const { body } = await it.send({ t: 'مرحبا 👋', c: 0 })
  assert.equal(body.status, 'live')
  const page = (await it.read()).body
  assert.deepEqual(page, { notes: [body.note], total: 1, next: null })
})

test('closed: writing stops, reading and retries go on', async () => {
  await it.mode('live')
  const key = crypto.randomUUID()
  await it.send({ key })
  await it.mode('closed')
  const refused = await it.send()
  assert.equal(refused.status, 503)
  assert.deepEqual(refused.body, { error: 'closed' })
  assert.equal((await it.send({ key })).status, 200)
  assert.equal((await it.read()).body.total, 1)
})

test('the same key never makes a second note', async () => {
  const key = crypto.randomUUID()
  const first = await it.send({ key, t: 'first' })
  const again = await it.send({ key: key.toUpperCase(), t: 'second' })
  assert.equal(again.status, 200)
  assert.deepEqual(again.body, first.body)

  const other = crypto.randomUUID()
  const together = await Promise.all(Array.from({ length: 4 }, () => it.send({ key: other, t: 'at once' })))
  assert.equal(new Set(together.map((answer) => answer.body.note.id)).size, 1)
  assert.equal(together.filter((answer) => answer.status === 201).length, 1)
  assert.equal((await it.rows()).length, 2)
})

test('reading goes through every live note once, newest first', async () => {
  await it.mode('live')
  await it.db.batch(
    Array.from({ length: 30 }, (_, i) =>
      it.db.prepare("INSERT INTO notes (id, key, c, n, t, at, status) VALUES (?, ?, 1, '', ?, '2026-01-01T00:00:00.000Z', ?)").bind(`n${i}`, `k${i}`, `note ${i}`, i % 10 === 9 ? 'hidden' : 'live')
    )
  )
  const seen = []
  let next = ''
  do {
    const { body } = await it.read(`?limit=12${next && `&before=${next}`}`)
    assert.equal(body.total, 27)
    assert.ok(body.notes.length <= 12)
    seen.push(...body.notes.map((note) => note.id))
    next = body.next
  } while (next)
  assert.deepEqual(seen, Array.from({ length: 30 }, (_, i) => i).filter((i) => i % 10 !== 9).reverse().map((i) => `n${i}`))

  assert.equal((await it.read()).body.notes.length, 11)
  assert.equal((await it.read('?limit=500')).body.notes.length, 27)
  assert.equal((await it.read('?limit=0')).body.notes.length, 1)
  assert.equal((await it.read('?limit=abc')).body.notes.length, 11)
  const bad = await it.read('?before=1%20OR%201')
  assert.equal(bad.status, 400)
  assert.deepEqual(bad.body, { error: 'invalid', field: 'before' })
})

test('broken rules answer with the field', async () => {
  for (const [change, field] of [[{ c: 48 }, 'c'], [{ n: 'a'.repeat(25) }, 'n'], [{ t: ' ' }, 't'], [{ key: 'no' }, 'key']]) {
    const { status, body } = await it.send(change)
    assert.equal(status, 400)
    assert.deepEqual(body, { error: 'invalid', field })
  }
  for (const raw of ['', '{', '[]', 'null']) assert.deepEqual((await it.send({}, { raw })).body, { error: 'invalid', field: 'body' })
})

test('a body over 4 KB is refused', async () => {
  const { status, body } = await it.send({ extra: 'x'.repeat(4200) })
  assert.equal(status, 413)
  assert.deepEqual(body, { error: 'too_big' })
  // The longest note there can be still fits.
  assert.equal((await it.send({ n: '😀'.repeat(24), t: '👋'.repeat(140) })).status, 201)
})

test('links and blocked words are refused', async () => {
  for (const change of [{ t: 'go to shop.com' }, { t: 'fuck' }, { n: 'شرموطة' }]) {
    const { status, body } = await it.send(change)
    assert.equal(status, 422)
    assert.deepEqual(body, { error: 'not_allowed' })
  }
  assert.equal((await it.rows()).length, 0)
})

test('the trap looks like success, and the note goes in the bin', async () => {
  await it.mode('live')
  const { status, body } = await it.send({ website: 'http://spam.example', t: 'I may be a person' })
  assert.equal(status, 201)
  assert.equal(body.status, 'waiting')
  const [row] = await it.rows()
  assert.equal(row.status, 'deleted')
  assert.equal(row.trap, 1)
  assert.equal((await it.read()).body.total, 0)
  assert.equal((await it.send({ website: 'x', c: 'broken' })).status, 201)
  assert.equal((await it.rows()).length, 1)
})

test('bots in the trap can only fill the bin so far', async () => {
  for (let i = 0; i < 23; i++) assert.equal((await it.send({ website: 'x' })).status, 201)
  assert.equal((await it.rows()).length, 20)
  assert.equal((await it.send()).body.status, 'waiting')
})

test('one visitor: five notes in ten minutes, then wait', async () => {
  const visitor = it.newVisitor()
  const key = crypto.randomUUID()
  await it.send({ key }, { visitor })
  for (let i = 0; i < 4; i++) assert.equal((await it.send({}, { visitor })).status, 201)
  const { status, headers, body } = await it.send({}, { visitor })
  assert.equal(status, 429)
  assert.equal(body.error, 'slow_down')
  assert.ok(body.retry_after > 590 && body.retry_after <= 600)
  assert.equal(headers.get('retry-after'), String(body.retry_after))
  assert.equal(headers.get('access-control-allow-origin'), SITE)
  assert.equal((await it.send({ key }, { visitor })).status, 200, 'a retry still works')
  assert.equal((await it.send()).status, 201, 'someone else can still write')

  await it.db.prepare("UPDATE limits SET ends = 1 WHERE name LIKE 'visitor-short%'").run()
  assert.equal((await it.send({}, { visitor: visitor })).status, 201, 'and so can they, later')
})

test('hammering is stopped before it reaches the database', async () => {
  const visitor = it.newVisitor()
  const codes = []
  for (let i = 0; i < 14; i++) codes.push((await it.send({ c: 99 }, { visitor })).status)
  assert.ok(codes.includes(429))
  assert.equal((await it.rows('SELECT * FROM limits')).length, 0)
})

test('one visitor with many IPv6 addresses is one visitor', async () => {
  const codes = []
  for (let i = 1; i <= 6; i++) codes.push((await it.send({}, { visitor: `2001:db8:1:2::${i}` })).status)
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 429])
  assert.equal((await it.send({}, { visitor: '2001:db8:1:3::1' })).status, 201)
})

test('everyone together has a ceiling', async () => {
  await it.db.prepare("INSERT INTO limits (name, used, ends) VALUES ('all-day', 99, ?)").bind(Date.now() + 3_600_000).run()
  assert.equal((await it.send()).status, 201)
  const { status, body } = await it.send()
  assert.equal(status, 429)
  assert.ok(body.retry_after > 3500)
})

test('no IP address is stored anywhere', async () => {
  await it.send({}, { visitor: '203.0.113.200' })
  const everything = JSON.stringify([await it.rows(), await it.rows('SELECT * FROM limits'), await it.rows('SELECT * FROM settings')])
  assert.ok(everything.includes('visitor-day:'))
  assert.ok(!everything.includes('203.0.113'))
})

test('only the portfolio may write, and only it is let in by CORS', async () => {
  for (const origin of [null, 'https://evil.example', 'https://shumokh.dev.evil.example', 'http://shumokh.dev', 'null', 'http://localhost:3000']) {
    const { status, headers, body } = await it.send({}, { origin })
    assert.equal(status, 403, String(origin))
    assert.deepEqual(body, { error: 'wrong_origin' })
    assert.equal(headers.get('access-control-allow-origin'), null)
  }
  for (const origin of [SITE, 'https://www.shumokh.dev']) {
    const { status, headers } = await it.send({}, { origin })
    assert.equal(status, 201)
    assert.equal(headers.get('access-control-allow-origin'), origin)
    assert.equal(headers.get('vary'), 'Origin')
  }
  const ask = await it.fetch('/api/notes', { method: 'OPTIONS', headers: { origin: SITE, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } })
  assert.equal(ask.status, 204)
  assert.equal(ask.headers.get('access-control-allow-origin'), SITE)
  assert.match(ask.headers.get('access-control-allow-headers'), /content-type/)
  assert.equal((await it.read('', { origin: 'https://evil.example' })).headers.get('access-control-allow-origin'), null)
})

test('other addresses and methods answer in JSON', async () => {
  const lost = await it.fetch('/api/other')
  assert.equal(lost.status, 404)
  assert.deepEqual(await lost.json(), { error: 'not_found' })
  assert.equal((await it.fetch('/api/notes', { method: 'DELETE' })).status, 405)
})

test('a broken database answers "down", readable by the page', async () => {
  await it.db.prepare('DROP TABLE notes').run()
  for (const { status, headers, body } of [await it.read(), await it.send()]) {
    assert.equal(status, 500)
    assert.deepEqual(body, { error: 'down' })
    assert.equal(headers.get('access-control-allow-origin'), SITE)
  }
})

test('every night the bin and the finished limits are emptied', async () => {
  const old = new Date(Date.now() - 31 * 86_400_000).toISOString()
  const recent = new Date(Date.now() - 29 * 86_400_000).toISOString()
  const put = (id, status, deletedAt) =>
    it.db.prepare("INSERT INTO notes (id, key, c, n, t, at, status, deleted_at) VALUES (?1, ?1, 1, '', 'x', ?2, ?3, ?4)").bind(id, old, status, deletedAt)
  await it.db.batch([put('old-bin', 'deleted', old), put('new-bin', 'deleted', recent), put('old-live', 'live', null)])
  await it.db.prepare("INSERT INTO limits (name, used, ends) VALUES ('past', 1, 1), ('future', 1, ?)").bind(Date.now() + 99_999).run()
  await it.worker.scheduled({ cron: '17 0 * * *' })
  assert.deepEqual((await it.rows()).map((row) => row.id), ['new-bin', 'old-live'])
  assert.deepEqual((await it.rows('SELECT name FROM limits')).map((row) => row.name), ['future'])
})
