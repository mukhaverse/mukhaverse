// Who may look after the guestbook: only Shumokh.
// SIGN_IN (wrangler.jsonc) picks the way in: "github" (her account, by its number)
// or "password" (the ADMIN_PASSWORD secret). Everything after the door is the same.
import { base64url, same, sign } from './visitor.js'

const DAYS = 30
const SESSION = 'guestbook'
const LOGIN = 'guestbook-login'
const PASSWORD_MIN = 16

export const usesPassword = (env) => env.SIGN_IN === 'password'

// On https the cookies are locked to this exact address, so no other site under
// the same workers.dev name can read or plant them.
const nameOf = (name, url) => (url.protocol === 'https:' ? `__Host-${name}` : name)

function cookie(name, value, seconds, url) {
  return `${nameOf(name, url)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${url.protocol === 'https:' ? '; Secure' : ''}`
}

function readCookie(request, name, url) {
  const start = `${nameOf(name, url)}=`
  const found = (request.headers.get('cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(start))
  return found?.slice(start.length) ?? ''
}

// The person a session belongs to. Changing the password, the account or the way
// in changes this, which signs every old session out.
const owner = (env) => (usesPassword(env) ? `password\n${env.ADMIN_PASSWORD}` : `github\n${env.ADMIN_GITHUB_ID}`)

export async function isSignedIn(request, env, url) {
  const [ends, signature] = readCookie(request, SESSION, url).split('.')
  if (!signature || !(Number(ends) > Date.now())) return false
  return same(signature, await sign(env, 'session', `${ends}\n${owner(env)}`))
}

export async function sessionCookie(env, url) {
  const ends = Date.now() + DAYS * 86_400_000
  return cookie(SESSION, `${ends}.${await sign(env, 'session', `${ends}\n${owner(env)}`)}`, DAYS * 86_400, url)
}

export const noSession = (url) => cookie(SESSION, '', 0, url)

export async function isPassword(env, typed) {
  const password = env.ADMIN_PASSWORD ?? ''
  if (!usesPassword(env) || [...password].length < PASSWORD_MIN) return false
  return same(String(typed ?? ''), password)
}

// --- GitHub ---

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const callback = (url) => `${url.origin}/admin/callback`

/** Off to GitHub, remembering which trip this was. It asks for no permissions. */
export async function toGitHub(env, url) {
  const state = random()
  const verifier = random()
  const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  const query = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: callback(url),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    allow_signup: 'false',
  })
  return {
    location: `https://github.com/login/oauth/authorize?${query}`,
    cookie: cookie(LOGIN, `${state}.${verifier}`, 600, url),
  }
}

export const noLogin = (url) => cookie(LOGIN, '', 0, url)

/** Back from GitHub: true only for the one allowed account. */
export async function isOwnerOnGitHub(request, env, url) {
  const [state, verifier] = readCookie(request, LOGIN, url).split('.')
  const code = url.searchParams.get('code')
  if (!state || !verifier || !code || !(await same(state, url.searchParams.get('state') ?? ''))) return false

  const answer = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: callback(url),
      code_verifier: verifier,
    }),
  })
  const { access_token: token } = await answer.json()
  if (!token) return false

  // Asked once, then the token is forgotten.
  const user = await fetch('https://api.github.com/user', {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'guestbook' },
  })
  if (!user.ok) return false
  const { id } = await user.json()
  return Boolean(env.ADMIN_GITHUB_ID) && String(id) === env.ADMIN_GITHUB_ID
}
