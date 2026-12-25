import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { HERE, OWNER, start } from './server.js'

const PASSWORD = 'a long test password'
const cookieOf = (response, name) => response.headers.getSetCookie().find((line) => line.startsWith(`__Host-${name}=`))
const pair = (line) => line.split(';')[0]
const post = (it, path, fields, cookie, origin = HERE) =>
  it.fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': it.newVisitor(), ...(origin && { origin }), ...(cookie && { cookie }) },
    body: new URLSearchParams(fields).toString(),
  })

describe('looking after the notes', () => {
  const it = start({ SIGN_IN: 'password', ADMIN_PASSWORD: PASSWORD })
  const signIn = async () => pair(cookieOf(await post(it, '/admin/in', { password: PASSWORD }), 'guestbook'))
  const page = async (cookie, query = '') => (await it.fetch(`/admin${query}`, { headers: { cookie } })).text()

  test('nothing shows and nothing moves without signing in', async () => {
    const { body } = await it.send({ t: 'private until approved' })
    const door = await it.fetch('/admin')
    assert.equal(door.status, 401)
    assert.ok(!(await door.text()).includes('private until approved'))
    for (const cookie of [undefined, '__Host-guestbook=9999999999999.forged', '__Host-guestbook=', 'guestbook=1.1']) {
      await post(it, '/admin/move', { id: body.note.id, to: 'live' }, cookie)
      await post(it, '/admin/mode', { mode: 'live' }, cookie)
    }
    assert.equal((await it.rows())[0].status, 'waiting')
    assert.equal((await it.rows('SELECT value FROM settings'))[0].value, 'review')
  })

  test('the password: wrong is refused, right gives a locked cookie', async () => {
    const wrong = await post(it, '/admin/in', { password: 'nope' })
    assert.equal(wrong.status, 403)
    assert.equal(cookieOf(wrong, 'guestbook'), undefined)
    const line = cookieOf(await post(it, '/admin/in', { password: PASSWORD }), 'guestbook')
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(line.includes(part), part)
    // GitHub's way in is shut while the password is in use.
    assert.equal((await it.fetch('/admin/callback?code=x&state=y')).status, 401)
  })

  test('guessing the password is slowed down', async () => {
    const codes = []
    for (let i = 0; i < 14; i++) {
      codes.push((await it.fetch('/admin/in', { method: 'POST', headers: { origin: HERE, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '192.0.2.9' }, body: 'password=guess' })).status)
    }
    assert.ok(codes.includes(429))
  })

  test('approve, hide, delete and undo', async () => {
    const cookie = await signIn()
    const id = (await it.send({ t: 'please approve me' })).body.note.id
    assert.ok((await page(cookie)).includes('please approve me'))
    const move = async (to, extra) => (await post(it, '/admin/move', { id, to, tab: 'waiting', ...extra }, cookie)).headers.get('location')
    const isPublic = async () => (await it.read()).body.total === 1

    const after = await move('live')
    assert.ok(await isPublic())
    const undoPage = await page(cookie, after.slice('/admin'.length))
    assert.match(undoPage, /On the page now/)
    assert.match(undoPage, /name="undo" value="1"[^]*value="waiting">Undo/)

    assert.equal(await move('waiting', { undo: 1 }), '/admin?tab=waiting')
    assert.ok(!(await isPublic()))
    await move('live')
    await move('hidden')
    assert.ok(!(await isPublic()))
    await move('live')
    await move('deleted')
    assert.ok(!(await isPublic()))
    assert.ok((await it.rows())[0].deleted_at)
    assert.ok((await page(cookie, '?tab=deleted')).includes('please approve me'))
    await move('live', { undo: 1 })
    assert.ok(await isPublic())
    assert.equal((await it.rows())[0].deleted_at, null)
  })

  test('the switch for new notes', async () => {
    const cookie = await signIn()
    for (const mode of ['live', 'closed', 'review']) {
      await post(it, '/admin/mode', { mode }, cookie)
      assert.match(await page(cookie), new RegExp(`value="${mode}" aria-pressed="true"`))
    }
    await post(it, '/admin/mode', { mode: 'live' }, cookie)
    assert.equal((await it.send()).body.status, 'live')
    assert.equal((await post(it, '/admin/mode', { mode: 'anything' }, cookie)).status, 404)
  })

  test('other websites can’t press her buttons', async () => {
    const cookie = await signIn()
    const id = (await it.send()).body.note.id
    for (const origin of ['https://shumokh.dev', 'https://other.guestbook.test', 'null', null]) {
      assert.equal((await post(it, '/admin/move', { id, to: 'live' }, cookie, origin)).status, 403)
    }
    assert.equal((await it.rows())[0].status, 'waiting')
  })

  test('a note is always shown as text, and the page runs no scripts', async () => {
    const cookie = await signIn()
    await it.send({ n: '"><script>', t: '<img src=x onerror=alert(1)> & \'quotes\'' })
    const response = await it.fetch('/admin', { headers: { cookie } })
    const html = await response.text()
    assert.ok(!html.includes('<img'))
    assert.ok(!html.includes('<script'))
    assert.ok(html.includes('&#60;img src=x'))
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
    assert.ok(!response.headers.get('content-security-policy').includes('script-src'))
    assert.equal(response.headers.get('cache-control'), 'no-store')
  })

  test('long lists go page by page', async () => {
    const cookie = await signIn()
    await it.db.batch(
      Array.from({ length: 35 }, (_, i) =>
        it.db.prepare("INSERT INTO notes (id, key, c, n, t, at, status) VALUES (?1, ?1, 1, '', ?1, '2026-01-01T00:00:00.000Z', 'waiting')").bind(`number-${i}-`)
      )
    )
    const first = await page(cookie)
    assert.ok(first.includes('number-34-') && !first.includes('number-4-'))
    const second = await page(cookie, first.match(/href="\/admin(\?tab=waiting&amp;before=\d+)"/)[1].replace('&amp;', '&'))
    assert.ok(second.includes('number-4-') && second.includes('number-0-') && !second.includes('Older notes'))
  })

  test('signing out', async () => {
    const cookie = await signIn()
    assert.match(cookieOf(await post(it, '/admin/out', {}, cookie), 'guestbook'), /Max-Age=0/)
  })
})

describe('a password that is too short', () => {
  const it = start({ SIGN_IN: 'password', ADMIN_PASSWORD: 'short' })
  test('never opens the door', async () => {
    assert.equal((await post(it, '/admin/in', { password: 'short' })).status, 403)
  })
})

describe('GitHub', () => {
  const it = start()
  const real = globalThis.fetch
  afterEach(() => (globalThis.fetch = real))

  // Stands in for GitHub: says the person has this account number.
  function gitHub(id) {
    const calls = []
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init)
      if (request.url === 'https://github.com/login/oauth/access_token') {
        calls.push(await request.json())
        return Response.json({ access_token: 'temporary' })
      }
      if (request.url === 'https://api.github.com/user') {
        calls.push(request.headers.get('authorization'))
        return Response.json({ id })
      }
      return real(input, init)
    }
    return calls
  }

  async function leave() {
    const response = await it.fetch('/admin/in', { headers: { 'cf-connecting-ip': it.newVisitor() } })
    return { to: new URL(response.headers.get('location')), cookie: pair(cookieOf(response, 'guestbook-login')) }
  }
  const comeBack = (state, cookie) => it.fetch(`/admin/callback?code=abc&state=${state}`, { headers: { cookie, 'cf-connecting-ip': it.newVisitor() } })

  test('her account gets in', async () => {
    const calls = gitHub(Number(OWNER))
    const { to, cookie } = await leave()
    assert.equal(to.origin + to.pathname, 'https://github.com/login/oauth/authorize')
    assert.equal(to.searchParams.get('redirect_uri'), `${HERE}/admin/callback`)
    assert.equal(to.searchParams.get('scope'), null)

    const back = await comeBack(to.searchParams.get('state'), cookie)
    assert.equal(back.status, 303)
    assert.equal(calls[0].client_secret, 'test-github-secret')
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(calls[0].code_verifier))
    assert.equal(Buffer.from(hash).toString('base64url'), to.searchParams.get('code_challenge'))
    assert.equal(calls[1], 'Bearer temporary')
    const session = pair(cookieOf(back, 'guestbook'))
    assert.equal((await it.fetch('/admin', { headers: { cookie: session } })).status, 200)
  })

  test('any other account is turned away', async () => {
    gitHub(1)
    const { to, cookie } = await leave()
    const back = await comeBack(to.searchParams.get('state'), cookie)
    assert.equal(back.status, 403)
    assert.equal(cookieOf(back, 'guestbook'), undefined)
  })

  test('a trip that did not start here is refused before asking GitHub', async () => {
    const calls = gitHub(Number(OWNER))
    const { cookie } = await leave()
    assert.equal((await comeBack('made-up', cookie)).status, 403)
    assert.equal((await comeBack('made-up', '')).status, 403)
    assert.equal(calls.length, 0)
  })

  test('the password way in is shut', async () => {
    assert.equal((await post(it, '/admin/in', { password: '' })).headers.get('location'), '/admin')
    assert.match(await (await it.fetch('/admin')).text(), /Sign in with GitHub/)
  })
})
