// What a note may be. No database here, only text in and an answer out.
import { ARABIC, ENGLISH, NOT_LINKS, SIGNS } from './words.js'

export const CHARACTERS = 48
export const NAME_MAX = 24
export const NOTE_MAX = 140

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Marks that print nothing or flip the direction of the text around them.
// The joiners inside emoji and Arabic (U+200C to U+200F) stay.
const UNSEEN = /[\p{Cc}\u00AD\u200B\u2060\u202A-\u202E\u2066-\u2069\uFEFF]/gu
// Something a person can see: not only spaces, marks and blank look-alikes.
const VISIBLE = /[^\p{C}\p{Z}\p{M}\u115F\u1160\u2800\u3164\uFFA0]/u

/** One line of plain text: line breaks become spaces, unseen marks go. */
export function clean(text) {
  const line = text
    .toWellFormed()
    .replace(/[ \t]*[\r\n\v\f\u0085\u2028\u2029]+[ \t]*/g, ' ')
    .replace(/\t/g, ' ')
    .replace(UNSEEN, '')
    .replace(/(\p{M}{4})\p{M}+/gu, '$1') // no towers of accents
    .trim()
  return VISIBLE.test(line) ? line : ''
}

/** Characters as people count them on the page: code points. */
export const size = (text) => [...text].length

/** The body of a POST as a note, or the field that breaks a rule. */
export function readNote(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { field: 'body' }
  const { key, c, n = '', t } = body
  if (typeof key !== 'string' || !UUID.test(key)) return { field: 'key' }
  if (!Number.isInteger(c) || c < 0 || c >= CHARACTERS) return { field: 'c' }
  if (typeof n !== 'string') return { field: 'n' }
  if (typeof t !== 'string') return { field: 't' }
  const note = { key: key.toLowerCase(), c, n: clean(n), t: clean(t) }
  if (size(note.n) > NAME_MAX) return { field: 'n' }
  if (!note.t || size(note.t) > NOTE_MAX) return { field: 't' }
  return { note }
}

/** Links and blocked words, in the name or the note. */
export const isAllowed = ({ n, t }) => ![n, t].some((text) => hasLink(text) || hasBlockedWord(text))

// --- links ---

const ENDINGS = 'com|net|org|io|dev|app|ai|xyz|ru|cn|co|biz|sa|uk|ly|gg'
const LINKS = [
  /\b(?:https?|hxxps?|ftp):/,
  /\bwww\./,
  /[\p{L}\p{N}]@[\p{L}\p{N}-]+\.\p{L}{2,}/u, // an email address
  new RegExp(`[\\p{L}\\p{N}]\\.(?:${ENDINGS})(?![\\p{L}\\p{N}])`, 'u'), // name.com
  /[\p{L}\p{N}]\.[a-z]{2,}\/[^\s]/u, // t.me/someone
]

export function hasLink(text) {
  let plain = text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/。/g, '.').replace(/\s*[[(]\s*(?:dot|\.)\s*[\])]\s*/g, '.')
  for (const name of NOT_LINKS) {
    plain = plain.replace(new RegExp(`(?<![\\p{L}\\p{N}.@/-])${name.replaceAll('.', '\\.')}(?![\\p{L}\\p{N}/-])`, 'gu'), ' ')
  }
  return LINKS.some((link) => link.test(plain))
}

// --- words ---

// Same letter, same spelling: capitals, accents, vowel marks and the Arabic
// letters people type in several ways all become one form.
const fold = (text) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\p{M}\p{Cf}ـ]/gu, '')
    .replace(/ٱ/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')

const SWAPS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }
const PREFIXES = ['و', 'يا', 'ال', 'وال', 'بال', 'لل']

const whole = new Set()
const starts = []
const phrases = []
for (const entry of `${ENGLISH},${ARABIC}`.split(/[,\n]/)) {
  const word = fold(entry).trim().replace(/\s+/g, ' ')
  if (!word) continue
  if (word.includes(' ')) phrases.push(` ${word} `)
  else if (word.endsWith('*')) starts.push(word.slice(0, -1))
  else whole.add(word)
}

const isBlocked = (word) => whole.has(word) || starts.some((start) => word.startsWith(start))

// "fuuuck" is tried as written, with long runs cut to two letters, and to one.
const spellings = (word) => [word, word.replace(/(.)\1{2,}/gu, '$1$1'), word.replace(/(.)\1+/gu, '$1')]

export function hasBlockedWord(text) {
  if (SIGNS.some((sign) => text.includes(sign))) return true
  const plain = fold(text)
  const words = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const tries = [...words]

  for (const chunk of plain.split(/\s+/)) {
    const bare = chunk.replace(/^[^\p{L}\p{N}@$]+|[^\p{L}\p{N}$]+$/gu, '')
    if (!/\p{L}/u.test(bare)) continue
    tries.push(bare.replace(/[^\p{L}\p{N}]/gu, '')) // f.u.c.k
    tries.push(bare.replace(/[013457@$!]/g, (sign) => SWAPS[sign]).replace(/[^\p{L}\p{N}]/gu, '')) // sh1t
  }

  // f u c k: single letters next to each other are read as one word.
  let run = ''
  for (const word of [...words, '  ']) {
    if (size(word) === 1) run += word
    else {
      if (size(run) > 2) tries.push(run)
      run = ''
    }
  }

  const spelled = ` ${words.join(' ')} `
  if (phrases.some((phrase) => spelled.includes(phrase))) return true
  return tries.some((word) => {
    const forms = [word, ...PREFIXES.filter((p) => word.startsWith(p) && word.length > p.length + 1).map((p) => word.slice(p.length))]
    return forms.some((form) => spellings(form).some(isBlocked))
  })
}
