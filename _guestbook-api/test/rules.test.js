import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clean, hasBlockedWord, hasLink, isAllowed, readNote, size } from '../src/rules.js'

const key = '6f1c3c52-7a55-4b1f-9a55-0c8f2f1f7a11'
const read = (change) => readNote({ key, c: 41, n: 'Nora', t: 'Hello', website: '', ...change })

test('a good note is kept as it is', () => {
  assert.deepEqual(read({}).note, { key, c: 41, n: 'Nora', t: 'Hello' })
  assert.equal(read({ n: '' }).note.n, '')
  assert.equal(read({ n: undefined }).note.n, '')
})

test('the character is a whole number from 0 to 47', () => {
  for (const c of [0, 47]) assert.ok(read({ c }).note)
  for (const c of [-1, 48, 1.5, '4', null, undefined]) assert.equal(read({ c }).field, 'c')
})

test('lengths are counted in code points, after trimming', () => {
  assert.ok(read({ t: '👋'.repeat(140) }).note)
  assert.equal(read({ t: '👋'.repeat(141) }).field, 't')
  assert.ok(read({ t: `  ${'س'.repeat(140)}  ` }).note)
  assert.ok(read({ n: '😀'.repeat(24) }).note)
  assert.equal(read({ n: 'a'.repeat(25) }).field, 'n')
  assert.equal(size('👋a'), 2)
})

test('an empty note is refused, even when it is made of blanks', () => {
  for (const t of ['', '   ', '\n\n', '\u200B\u200B', '\u2800', '\u3164', undefined, 5]) assert.equal(read({ t }).field, 't')
})

test('a wrong key or body is refused', () => {
  for (const bad of ['', 'x', undefined, 7]) assert.equal(read({ key: bad }).field, 'key')
  for (const bad of [null, [], 'text', 4]) assert.equal(readNote(bad).field, 'body')
})

test('text becomes one plain line', () => {
  assert.equal(clean(' one\r\ntwo\n\nthree\tfour '), 'one two three four')
  assert.equal(clean('safe\u202Etxt\u0000'), 'safetxt')
  assert.equal(clean('a\uD800b'), 'a\uFFFDb')
  assert.equal(clean('👩‍💻 مرحبًا'), '👩‍💻 مرحبًا')
  assert.equal([...clean('e' + '\u0301'.repeat(40))].length, 5)
  assert.equal(clean('<b>hi</b>'), '<b>hi</b>')
})

test('links are caught', () => {
  for (const text of [
    'see https://a.example', 'HTTP://x', 'www.something', 'buy at shop.com now', 'Shop.COM', 'me@mail.example', 't.me/someone',
    'bit.ly/abc', 'shop[.]com', 'shop (dot) com', 'shop。com', 'shumokh.dev/login', 'shumokh.dev.evil.com', 'fakeshumokh.dev', 'زوروا موقعي.com',
  ]) assert.ok(hasLink(text), text)
})

test('things that only look like links are fine', () => {
  for (const text of [
    'I like node.js and asp.net', 'Socket.io fan', 'love shumokh.dev', 'Wow.this is nice', 'v1.5/10', 'Hi... there', 'e.g. this', '10/10', 'يا سلام.رائع',
  ]) assert.ok(!hasLink(text), text)
})

test('blocked words are caught in the ways people hide them', () => {
  for (const text of [
    'fuck', 'FUUUCK this', 'f u c k', 'f.u.c.k', 'sh1t!', '$hit', 'what an ass', 'asss', 'you, bitches', 'just kill yourself', 'fück',
    'كس', 'كُسّ', 'يا شرموطة', 'الشرموطه', 'ابن الكلب', 'سـكـس', 'كل زق', '🖕',
  ]) assert.ok(hasBlockedWord(text), text)
})

test('ordinary words are left alone', () => {
  for (const text of [
    'first class work', 'a classic assessment', 'cocktail', 'Scunthorpe', 'Essex', 'as good as it gets', 'I passed!', 'shiitake', 'grape juice', 'Dickens', 'hello',
    'كسر الجمود', 'عندي كلب جميل', 'الكلب نايم', 'قهوة سادة', 'مكسب', 'عكس', 'خولة', 'السلام عليكم', 'ما شاء الله تبارك الله', 'a b c d',
  ]) assert.ok(!hasBlockedWord(text), text)
})

test('the name follows the same rules as the note', () => {
  assert.ok(!isAllowed({ n: 'shop.com', t: 'hi' }))
  assert.ok(!isAllowed({ n: 'bitch', t: 'hi' }))
  assert.ok(isAllowed({ n: '', t: 'hi' }))
})
