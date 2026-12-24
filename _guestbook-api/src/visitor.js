// Signing and scrambling, both with SESSION_SECRET.
const encode = (text) => new TextEncoder().encode(text)
export const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function sign(env, purpose, text) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set')
  const key = await crypto.subtle.importKey('raw', encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return base64url(await crypto.subtle.sign('HMAC', key, encode(`${purpose}\n${text}`)))
}

/** Same text? Takes the same time whether the first or the last letter differs. */
export async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map((text) => crypto.subtle.digest('SHA-256', encode(text))))
  return crypto.subtle.timingSafeEqual(x, y)
}

/** A visitor as a scrambled code. The IP address itself is never written anywhere. */
export function visitorOf(request, env) {
  let ip = request.headers.get('cf-connecting-ip') ?? 'local'
  // One home or phone gets a whole block of IPv6 addresses: count the block, not the address.
  if (ip.includes(':')) {
    const [head, tail] = ip.toLowerCase().split('::')
    const left = head ? head.split(':') : []
    const right = tail ? tail.split(':') : []
    const middle = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length)
    ip = [...left, ...Array(middle).fill('0'), ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')
  }
  return sign(env, 'visitor', ip)
}
