// Shumokh's page: new notes, approve, hide, delete, undo, and the switch for new
// notes. Plain pages and forms, with no script at all.
import { counts, byId, getMode, list, MODES, move, setMode, STATUSES } from './notes.js'
import { adminPage, messagePage, signInPage, STYLE } from './admin-page.js'
import { isOwnerOnGitHub, isPassword, isSignedIn, noLogin, noSession, sessionCookie, toGitHub, usesPassword } from './sign-in.js'
import { visitorOf } from './visitor.js'

const PAGE = 30

export async function admin(request, env, url) {
  try {
    return await route(request, env, url)
  } catch (error) {
    console.error(error)
    return page(messagePage('Something broke. Try again in a minute.'), 500)
  }
}

async function route(request, env, url) {
  const path = url.pathname.replace(/\/$/, '')
  const at = `${request.method} ${path}`

  if (at === 'GET /admin/style.css') return new Response(STYLE, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' } })

  // Another website can't press these buttons for her.
  if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return page(messagePage('Request refused.'), 403)

  if (at === 'GET /admin/in' || at === 'POST /admin/in' || at === 'GET /admin/callback') {
    const { success } = await env.RL_LOGIN.limit({ key: await visitorOf(request, env) })
    if (!success) return page(messagePage('Too many tries. Wait a minute.'), 429)
  }
  if (at === 'GET /admin/in' && !usesPassword(env)) {
    const trip = await toGitHub(env, url)
    return go(trip.location, [trip.cookie])
  }
  if (at === 'GET /admin/callback' && !usesPassword(env)) {
    const ok = await isOwnerOnGitHub(request, env, url)
    if (!ok) return page(messagePage('That didn’t work. Only Shumokh can sign in here.'), 403, [noLogin(url)])
    return go('/admin', [await sessionCookie(env, url), noLogin(url)])
  }
  if (at === 'POST /admin/in' && usesPassword(env)) {
    const form = await request.formData()
    if (!(await isPassword(env, form.get('password')))) return page(signInPage(true, 'That isn’t the password.'), 403)
    return go('/admin', [await sessionCookie(env, url)])
  }

  // Everything below needs her to be signed in.
  if (!(await isSignedIn(request, env, url))) {
    return request.method === 'GET' ? page(signInPage(usesPassword(env)), 401) : go('/admin')
  }

  if (at === 'GET /admin') return page(await show(env, url))
  if (request.method !== 'POST') return page(messagePage('There is nothing here.'), 404)

  const form = await request.formData()
  if (path === '/admin/out') return go('/admin', [noSession(url)])
  if (path === '/admin/mode' && MODES.includes(form.get('mode'))) {
    await setMode(env.DB, form.get('mode'))
    return go(`/admin?tab=${tabOf(form.get('tab'))}`)
  }
  if (path === '/admin/move' && STATUSES.includes(form.get('to'))) {
    const back = new URLSearchParams({ tab: tabOf(form.get('tab')) })
    const note = await byId(env.DB, String(form.get('id')))
    if (note) {
      await move(env.DB, note.id, form.get('to'))
      if (!form.get('undo')) {
        back.set('done', note.id)
        back.set('was', note.status)
      }
    }
    return go(`/admin?${back}`)
  }
  return page(messagePage('There is nothing here.'), 404)
}

const tabOf = (name) => (STATUSES.includes(name) ? name : 'waiting')

async function show(env, url) {
  const tab = tabOf(url.searchParams.get('tab'))
  const before = Number(url.searchParams.get('before')) || undefined
  const done = url.searchParams.get('done')
  const was = url.searchParams.get('was')
  const [notes, totals, mode, last] = await Promise.all([
    list(env.DB, tab, PAGE, before),
    counts(env.DB),
    getMode(env.DB),
    done && STATUSES.includes(was) ? byId(env.DB, done) : null,
  ])
  const undo = last && last.status !== was ? { note: last, was } : null
  return adminPage({ tab, notes: notes.notes, next: notes.next, totals, mode, undo })
}

function page(html, status = 200, cookies = []) {
  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'content-security-policy':
      "default-src 'none'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    'referrer-policy': 'same-origin',
    'strict-transport-security': 'max-age=31536000',
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex',
  })
  for (const value of cookies) headers.append('set-cookie', value)
  return new Response(html, { status, headers })
}

function go(location, cookies = []) {
  const headers = new Headers({ location, 'cache-control': 'no-store' })
  for (const value of cookies) headers.append('set-cookie', value)
  return new Response(null, { status: 303, headers })
}
